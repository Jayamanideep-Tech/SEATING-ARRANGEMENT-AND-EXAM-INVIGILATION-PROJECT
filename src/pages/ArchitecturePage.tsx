import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Filter, MessageSquare, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FeedbackReportRow, SeatingArrangement } from '@/types';
import { toast } from 'sonner';
import { generateArchitectureDocument, generateAttendanceDocument, generateSetsCountDocument, generateClassroomPapersCountDocument, generateFeedbackReportDocument } from '@/lib/wordGenerator';
import { generateAttendanceSheets } from '@/lib/attendanceGenerator';
import { APP_LOGO_PATH } from '@/constants/branding';
import { downloadBlobSafely } from '@/lib/download';

const LOGO_URL = APP_LOGO_PATH;

export default function ArchitecturePage() {
  const navigate = useNavigate();
  const [arrangements, setArrangements] = useState<SeatingArrangement[]>([]);
  const [filteredArrangements, setFilteredArrangements] = useState<SeatingArrangement[]>([]);
  const [feedbackRows, setFeedbackRows] = useState<FeedbackReportRow[]>([]);
  const [showFeedback, setShowFeedback] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [showResults, setShowResults] = useState(false);
  const [dates, setDates] = useState<string[]>([]);
  const [times, setTimes] = useState<string[]>([]);

  useEffect(() => {
    const data = sessionStorage.getItem('seatingArrangements');
    if (!data) {
      toast.error('No seating data found');
      navigate('/upload');
      return;
    }

    const parsedArrangements: SeatingArrangement[] = JSON.parse(data);
    setArrangements(parsedArrangements);

    const uniqueFeedback = new Map<string, FeedbackReportRow>();
    parsedArrangements.forEach((arrangement) => {
      arrangement.seats.flat().forEach((seat) => {
        const setName = seat.setName ?? 'Set A';
        const key = `${arrangement.date}|${arrangement.time}|${seat.subjectName}|${seat.branch}|${setName}`;

        if (!uniqueFeedback.has(key)) {
          uniqueFeedback.set(key, {
            id: key,
            date: arrangement.date,
            time: arrangement.time,
            subject: seat.subjectName,
            branch: seat.branch,
            setName,
            feedback: '',
          });
        }
      });
    });
    setFeedbackRows(Array.from(uniqueFeedback.values()));

    const uniqueDates = Array.from(new Set(parsedArrangements.map(a => a.date)));
    const uniqueTimes = Array.from(new Set(parsedArrangements.map(a => a.time)));
    setDates(uniqueDates);
    setTimes(uniqueTimes);
  }, [navigate]);

  const handleFeedbackChange = (id: string, value: string) => {
    setFeedbackRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, feedback: value } : row))
    );
  };

  const handleDownloadFeedbackReport = async () => {
    if (feedbackRows.length === 0) {
      toast.error('No feedback rows available');
      return;
    }

    try {
      toast.info('Generating Feedback report...');
      const blob = await generateFeedbackReportDocument(feedbackRows, LOGO_URL);
      downloadBlobSafely(blob, 'Feedback_Report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Feedback report downloaded');
    } catch (error) {
      console.error('Error generating feedback report:', error);
      toast.error('Failed to generate Feedback report');
    }
  };

  const handleApplyFilter = () => {
    if (!selectedDate || !selectedTime) {
      toast.error('Please select both date and time');
      return;
    }

    let filtered = arrangements;

    if (selectedDate) {
      filtered = filtered.filter(a => a.date === selectedDate);
    }

    if (selectedTime) {
      filtered = filtered.filter(a => a.time === selectedTime);
    }

    setFilteredArrangements(filtered);
    setShowResults(true);

    if (filtered.length === 0) {
      toast.warning('No arrangements found for selected filters');
    }
  };

  const handleDownloadArchitecture = async (arrangement: SeatingArrangement) => {
    try {
      toast.info('Generating architecture document...');
      const blob = await generateArchitectureDocument(arrangement, LOGO_URL);
      downloadBlobSafely(blob, `Architecture_${arrangement.classroom}_${arrangement.date.replace(/\//g, '-')}_${arrangement.time.replace(/:/g, '-')}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Architecture downloaded successfully');
    } catch (error: any) {
      console.error('Error generating architecture:', error);
      toast.error('Failed to generate architecture document');
    }
  };
  const handleDownloadStudentsArchitecture = async (arrangement: SeatingArrangement) => {
    try {
      toast.info('Generating students architecture document...');
      const blob = await generateArchitectureDocument(arrangement, LOGO_URL, false);
      downloadBlobSafely(blob, `Students_Architecture_${arrangement.classroom}_${arrangement.date.replace(/\//g, '-')}_${arrangement.time.replace(/:/g, '-')}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Students architecture downloaded successfully');
    } catch (error: any) {
      console.error('Error generating students architecture:', error);
      toast.error('Failed to generate students architecture document');
    }
  };

  const handleDownloadAttendance = async (arrangement: SeatingArrangement) => {
    try {
      toast.info('Generating attendance sheets...');
      const sheets = generateAttendanceSheets([arrangement]);
      const blob = await generateAttendanceDocument(sheets, LOGO_URL);
      downloadBlobSafely(blob, `Attendance_${arrangement.classroom}_${arrangement.date.replace(/\//g, '-')}_${arrangement.time.replace(/:/g, '-')}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Attendance sheet downloaded successfully');
    } catch (error: any) {
      console.error('Error generating attendance:', error);
      toast.error('Failed to generate attendance document');
    }
  };

  const handleDownloadAllArchitecture = async () => {
    if (!showResults || filteredArrangements.length === 0) {
      toast.error('Please apply filters first to view arrangements');
      return;
    }

    try {
      toast.info(`Generating architecture for ${filteredArrangements.length} classrooms...`);
      
      for (const arrangement of filteredArrangements) {
        const blob = await generateArchitectureDocument(arrangement, LOGO_URL);
        downloadBlobSafely(blob, `Architecture_${arrangement.classroom}_${arrangement.date.replace(/\//g, '-')}_${arrangement.time.replace(/:/g, '-')}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        // Small delay between downloads
        await new Promise(resolve => setTimeout(resolve, 500));
      }
      
      toast.success(`Downloaded ${filteredArrangements.length} architecture documents`);
    } catch (error: any) {
      console.error('Error generating architectures:', error);
      toast.error('Failed to generate architecture documents');
    }
  };
  const handleDownloadSetsCount = async () => {
    if (arrangements.length === 0) {
      toast.error('No seating arrangement data found');
      return;
    }

    try {
      toast.info('Generating Sets Count report...');
      const blob = await generateSetsCountDocument(arrangements);
      downloadBlobSafely(blob, 'Sets_Count_Report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Sets Count report downloaded');
    } catch (error) {
      console.error('Error generating sets count report:', error);
      toast.error('Failed to generate Sets Count report');
    }
  };

  const handleDownloadClassroomPapersCount = async () => {
    if (arrangements.length === 0) {
      toast.error('No seating arrangement data found');
      return;
    }

    try {
      toast.info('Generating Classroom Papers Count report...');
      const blob = await generateClassroomPapersCountDocument(arrangements);
      downloadBlobSafely(blob, 'Classroom_Papers_Count_Report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast.success('Classroom Papers Count report downloaded');
    } catch (error) {
      console.error('Error generating classroom papers count report:', error);
      toast.error('Failed to generate Classroom Papers Count report');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate('/upload')}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <img 
                src={LOGO_URL}
                alt="Logo" 
                className="h-10 w-auto object-contain sm:h-12"
              />
            </div>
            <h1 className="text-xl font-bold text-navy-900 sm:text-2xl">Seating Architecture</h1>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-gray-200">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <Filter className="w-5 h-5 text-gray-600" />
              <div className="text-sm font-medium text-gray-700">Filters and actions</div>
            </div>
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
              <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:gap-4 xl:flex-1">
              <Select value={selectedDate} onValueChange={setSelectedDate}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue placeholder="Select Date" />
                </SelectTrigger>
                <SelectContent>
                  {dates.map(date => (
                    <SelectItem key={date} value={date}>{date}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Select value={selectedTime} onValueChange={setSelectedTime}>
                <SelectTrigger className="w-full md:w-48">
                  <SelectValue placeholder="Select Time" />
                </SelectTrigger>
                <SelectContent>
                  {times.map(time => (
                    <SelectItem key={time} value={time}>{time}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button
                onClick={handleApplyFilter}
                className="w-full bg-primary hover:bg-primary/90 md:w-auto"
              >
                Apply Filter
              </Button>
              <Button
                onClick={handleDownloadSetsCount}
                variant="outline"
                className="w-full gap-2 md:w-auto"
                disabled={arrangements.length === 0}
              >
                <Download className="w-4 h-4" />
                Sets Count
              </Button>

              <Button
                onClick={handleDownloadClassroomPapersCount}
                variant="outline"
                className="w-full gap-2 md:w-auto"
                disabled={arrangements.length === 0}
              >
                <Download className="w-4 h-4" />
                Classroom Papers Count
              </Button>
              <Button
                onClick={() => setShowFeedback((prev) => !prev)}
                variant="outline"
                className="w-full gap-2 md:w-auto"
                disabled={feedbackRows.length === 0}
              >
                <MessageSquare className="w-4 h-4" />
                Feedback
              </Button>
              <Button
                onClick={handleDownloadFeedbackReport}
                variant="outline"
                className="w-full gap-2 md:w-auto"
                disabled={feedbackRows.length === 0}
              >
                <Download className="w-4 h-4" />
                Download Feedback Report
              </Button>
              <Button
                onClick={() => navigate('/exam-invigilation')}
                variant="outline"
                className="w-full gap-2 md:w-auto"
                disabled={arrangements.length === 0}
              >
                <ShieldCheck className="w-4 h-4" />
                Exam Invigilation
              </Button>

              {showResults && filteredArrangements.length > 0 && (
                <Button
                  onClick={handleDownloadAllArchitecture}
                  variant="outline"
                  className="w-full gap-2 md:w-auto"
                >
                  <Download className="w-4 h-4" />
                  Download All Classroom Architecture
                </Button>
              )}
              </div>
            </div>
            {showResults && (
              <div className="text-sm text-gray-600 xl:text-right">
                Showing {filteredArrangements.length} classroom(s)
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Arrangements Grid */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        {showFeedback && (
          <Card className="mb-8 shadow-md">
            <CardHeader className="pb-4">
              <CardTitle>Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300 text-sm">
                  <thead>
                    <tr className="bg-gray-100 text-left">
                      <th className="border border-gray-300 px-3 py-2">Date</th>
                      <th className="border border-gray-300 px-3 py-2">Time</th>
                      <th className="border border-gray-300 px-3 py-2">Subject</th>
                      <th className="border border-gray-300 px-3 py-2">Branch</th>
                      <th className="border border-gray-300 px-3 py-2">Set Name</th>
                      <th className="border border-gray-300 px-3 py-2 text-center">Syllabus</th>
                      <th className="border border-gray-300 px-3 py-2 text-center">Without Syllabus</th>
                      <th className="border border-gray-300 px-3 py-2">Feedback</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedbackRows.map((row) => (
                      <tr key={row.id}>
                        <td className="border border-gray-300 px-3 py-2">{row.date}</td>
                        <td className="border border-gray-300 px-3 py-2">{row.time}</td>
                        <td className="border border-gray-300 px-3 py-2">{row.subject}</td>
                        <td className="border border-gray-300 px-3 py-2">{row.branch}</td>
                        <td className="border border-gray-300 px-3 py-2">{row.setName}</td>
                        <td className="border border-gray-300 px-3 py-2">&nbsp;</td>
                        <td className="border border-gray-300 px-3 py-2">&nbsp;</td>
                        <td className="border border-gray-300 px-3 py-2">
                          <input
                            type="text"
                            value={row.feedback}
                            onChange={(event) => handleFeedbackChange(row.id, event.target.value)}
                            placeholder="Enter feedback"
                            className="w-full rounded border border-gray-300 px-2 py-1"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {!showResults ? (
          <div className="text-center py-12">
            <Filter className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-lg font-semibold mb-2">Please apply filters to view seating arrangements</p>
            <p className="text-gray-400 text-sm">Select a date and time, then click "Apply Filter" to display classroom seating</p>
          </div>
        ) : filteredArrangements.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No arrangements found for selected filters</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6">
            {filteredArrangements.map((arrangement, index) => (
              <Card key={index} className="shadow-lg hover:shadow-xl transition-shadow">
                <CardHeader className="bg-navy-800 text-white">
                  <CardTitle className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                      <div>Classroom: {arrangement.classroom}</div>
                      <div className="text-sm font-normal mt-1">
                        Branches: {arrangement.branches?.join(' & ') || 'N/A'}
                      </div>
                    </div>
                    <span className="text-sm font-normal">
                      {arrangement.date} | {arrangement.time}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 sm:p-6">
                  {/* Seating Grid */}
                  <div className="mb-4">
                    <div className="overflow-x-auto">
                      <div className="inline-grid gap-2" style={{ gridTemplateColumns: `repeat(${arrangement.columns}, minmax(72px, 1fr))` }}>
                        {arrangement.seats.map((row, rowIndex) => (
                          row.map((seat, colIndex) => (
                            <div
                              key={`${rowIndex}-${colIndex}`}
                              className="min-w-[72px] rounded border border-gray-300 bg-white p-2 text-center transition-colors hover:bg-gray-50 sm:min-w-[80px]"
                            >
                              <div className="text-xs font-bold text-primary mb-1">
                                Seat {seat.seatNumber}
                              </div>
                              <div className="text-sm font-semibold text-navy-800">
                                {seat.prn}
                              </div>
                              <div className="text-xs font-medium text-gray-700 mt-1">
                                {seat.branch}
                              </div>
                            </div>
                          ))
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="mb-4 flex flex-col gap-2 rounded bg-gray-50 p-3 text-sm text-gray-600 lg:flex-row lg:items-center lg:justify-between">
                    <span>Total Students: {arrangement.seats.flat().length}</span>
                    <span>Layout: {arrangement.rows} Rows x {arrangement.columns} Columns</span>
                    <span>Capacity: {arrangement.capacity}</span>
                  </div>

                  {/* Download Buttons */}
                  <div className="flex flex-col gap-2">
                    <Button
                      onClick={() => handleDownloadStudentsArchitecture(arrangement)}
                      variant="outline"
                      className="w-full"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Students Architecture
                    </Button>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Button
                        onClick={() => handleDownloadArchitecture(arrangement)}
                        className="flex-1 bg-primary hover:bg-primary/90"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download Architecture
                      </Button>
                      <Button
                        onClick={() => handleDownloadAttendance(arrangement)}
                        variant="outline"
                        className="flex-1"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download Attendance
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

