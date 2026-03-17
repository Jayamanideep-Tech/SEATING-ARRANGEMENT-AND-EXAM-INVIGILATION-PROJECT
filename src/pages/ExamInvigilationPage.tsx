import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Loader2, Mail, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { buildInvigilationAssignmentsForAllSlots, getInvigilationRooms, getInvigilationSlots, parseFacultyFile } from '@/lib/invigilation';
import { downloadBlobSafely } from '@/lib/download';
import { generateInvigilationSignatureDocument } from '@/lib/invigilationWordGenerator';
import { FacultyMember, InvigilationAssignment, SeatingArrangement } from '@/types';
import { APP_LOGO_PATH } from '@/constants/branding';

const ASSIGNMENT_STORAGE_KEY = 'examInvigilationAssignments';
const SMTP_STORAGE_KEY = 'examInvigilationSmtpSettings';
const ALL_DATES = '__ALL_DATES__';
const ALL_TIMES = '__ALL_TIMES__';

type MailServiceState = {
  status: 'checking' | 'ready' | 'unavailable';
  message: string;
  smtpConfigured: boolean;
};

type SmtpSettings = {
  senderEmail: string;
  password: string;
};

const buildApiEndpoints = (path: string) =>
  [
    import.meta.env.VITE_INVIGILATION_API_URL ? `${import.meta.env.VITE_INVIGILATION_API_URL}${path}` : '',
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? `http://127.0.0.1:5001${path}`
      : '',
    path,
  ].filter(Boolean);

const matchesSlot = (assignment: { date: string; time: string }, selectedDate: string, selectedTime: string) => {
  const dateMatch = selectedDate === ALL_DATES || assignment.date === selectedDate;
  const timeMatch = selectedTime === ALL_TIMES || assignment.time === selectedTime;
  return dateMatch && timeMatch;
};

export default function ExamInvigilationPage() {
  const navigate = useNavigate();
  const [arrangements, setArrangements] = useState<SeatingArrangement[]>([]);
  const [facultyFile, setFacultyFile] = useState<File | null>(null);
  const [facultyMembers, setFacultyMembers] = useState<FacultyMember[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedTime, setSelectedTime] = useState('');
  const [assignments, setAssignments] = useState<InvigilationAssignment[]>([]);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMailStatus, setShowMailStatus] = useState(false);
  const [mailService, setMailService] = useState<MailServiceState>({
    status: 'checking',
    message: 'Checking mail service...',
    smtpConfigured: false,
  });
  const [smtpSettings, setSmtpSettings] = useState<SmtpSettings>({
    senderEmail: '',
    password: '',
  });

  useEffect(() => {
    const raw = sessionStorage.getItem('seatingArrangements');
    if (!raw) {
      toast.error('Generate the seating arrangement first.');
      navigate('/upload');
      return;
    }

    const parsed: SeatingArrangement[] = JSON.parse(raw);
    const slots = getInvigilationSlots(parsed);
    setArrangements(parsed);
    if (slots.length > 0) {
      setSelectedDate(slots[0].date);
      setSelectedTime(slots[0].time);
    }

    const savedAssignments = sessionStorage.getItem(ASSIGNMENT_STORAGE_KEY);
    if (savedAssignments) {
      setAssignments(JSON.parse(savedAssignments));
    }

    const savedSmtpSettings = localStorage.getItem(SMTP_STORAGE_KEY);
    if (savedSmtpSettings) {
      try {
        setSmtpSettings(JSON.parse(savedSmtpSettings));
      } catch {
        localStorage.removeItem(SMTP_STORAGE_KEY);
      }
    }
  }, [navigate]);

  useEffect(() => {
    localStorage.setItem(SMTP_STORAGE_KEY, JSON.stringify(smtpSettings));
  }, [smtpSettings]);

  const slots = useMemo(() => getInvigilationSlots(arrangements), [arrangements]);
  const uniqueDates = useMemo(() => Array.from(new Set(slots.map((slot) => slot.date))), [slots]);

  const availableTimes = useMemo(() => {
    const relevantSlots = selectedDate === ALL_DATES ? slots : slots.filter((slot) => slot.date === selectedDate);
    return Array.from(new Set(relevantSlots.map((slot) => slot.time)));
  }, [selectedDate, slots]);

  const selectedDateLabel = selectedDate === ALL_DATES ? 'All Dates' : selectedDate;
  const selectedTimeLabel = selectedTime === ALL_TIMES ? 'All Times' : selectedTime;

  const selectedRooms = useMemo(() => {
    if (!selectedDate || !selectedTime) {
      return [];
    }

    const relevantSlots =
      selectedDate === ALL_DATES || selectedTime === ALL_TIMES
        ? slots.filter((slot) => matchesSlot(slot, selectedDate, selectedTime))
        : [{ date: selectedDate, time: selectedTime }];

    return relevantSlots.flatMap((slot) => getInvigilationRooms(arrangements, slot.date, slot.time));
  }, [arrangements, selectedDate, selectedTime, slots]);

  const filteredAssignments = useMemo(
    () => assignments.filter((assignment) => matchesSlot(assignment, selectedDate, selectedTime)),
    [assignments, selectedDate, selectedTime]
  );

  const assignedFacultySummary = useMemo(() => {
    return Array.from(
      assignments.reduce((map, assignment) => {
        const key = `${assignment.facultyId}|${assignment.facultyEmail}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            facultyName: assignment.facultyName,
            facultyEmail: assignment.facultyEmail,
            dutyCount: 0,
            slots: [] as string[],
          });
        }

        const item = map.get(key);
        if (item) {
          item.dutyCount += 1;
          item.slots.push(`${assignment.date} | ${assignment.time} | ${assignment.classroom}`);
        }
        return map;
      }, new Map<string, { key: string; facultyName: string; facultyEmail: string; dutyCount: number; slots: string[] }>())
    )
      .map(([, item]) => ({
        ...item,
        slots: Array.from(new Set(item.slots)),
      }))
      .sort((left, right) => right.dutyCount - left.dutyCount || left.facultyName.localeCompare(right.facultyName));
  }, [assignments]);

  const hasManualSmtpConfig = Boolean(
    smtpSettings.senderEmail.trim() &&
      smtpSettings.password.trim()
  );

  useEffect(() => {
    if (!selectedDate && uniqueDates.length > 0) {
      setSelectedDate(uniqueDates[0]);
      return;
    }

    if (selectedDate && selectedDate !== ALL_DATES && !uniqueDates.includes(selectedDate) && uniqueDates.length > 0) {
      setSelectedDate(uniqueDates[0]);
    }
  }, [selectedDate, uniqueDates]);

  useEffect(() => {
    if (!selectedDate) {
      return;
    }

    if (selectedDate === ALL_DATES) {
      if (!selectedTime || (selectedTime !== ALL_TIMES && !availableTimes.includes(selectedTime))) {
        setSelectedTime(ALL_TIMES);
      }
      return;
    }

    if (!selectedTime || (selectedTime !== ALL_TIMES && !availableTimes.includes(selectedTime))) {
      setSelectedTime(availableTimes[0] ?? '');
    }
  }, [availableTimes, selectedDate, selectedTime]);

  const checkMailService = async (): Promise<{ running: boolean; smtpConfigured: boolean }> => {
    setMailService({
      status: 'checking',
      message: 'Checking mail service...',
      smtpConfigured: false,
    });

    const endpoints = buildApiEndpoints('/api/invigilation/health');

    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint);
        if (!response.ok) {
          continue;
        }

        const payload = (await response.json()) as { smtpConfigured?: boolean };
        const smtpConfigured = Boolean(payload.smtpConfigured);

        setMailService({
          status: 'ready',
          message: smtpConfigured
            ? 'Mail service is ready.'
            : 'Mail API is running. Add sender mail settings below or configure SMTP in .env.',
          smtpConfigured,
        });
        return { running: true, smtpConfigured };
      } catch {
        continue;
      }
    }

    setMailService({
      status: 'unavailable',
      message: 'Mail API is not running. Start it with `npm run mail-api` from the project folder.',
      smtpConfigured: false,
    });
    return { running: false, smtpConfigured: false };
  };

  const handleFacultyFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    setFacultyFile(file);
    setAssignments([]);
    sessionStorage.removeItem(ASSIGNMENT_STORAGE_KEY);

    if (!file) {
      setFacultyMembers([]);
      return;
    }

    try {
      const parsedFaculty = await parseFacultyFile(file);
      if (parsedFaculty.length === 0) {
        toast.error('No valid faculty rows found in the uploaded file.');
        setFacultyMembers([]);
        return;
      }
      setFacultyMembers(parsedFaculty);
      toast.success(`Loaded ${parsedFaculty.length} faculty record(s).`);
    } catch (error) {
      console.error(error);
      toast.error('Failed to parse faculty file.');
      setFacultyMembers([]);
    }
  };

  const handleGenerateAssignments = async () => {
    if (!facultyFile || facultyMembers.length === 0) {
      toast.error('Upload the faculty Excel file first.');
      return;
    }
    if (arrangements.length === 0) {
      toast.error('No seating arrangement data found.');
      return;
    }

    setGenerating(true);
    try {
      const generatedAssignments = buildInvigilationAssignmentsForAllSlots(arrangements, facultyMembers);
      if (generatedAssignments.length === 0) {
        toast.error('No assignments could be generated.');
        return;
      }

      setAssignments(generatedAssignments);
      sessionStorage.setItem(ASSIGNMENT_STORAGE_KEY, JSON.stringify(generatedAssignments));
      toast.success(`Generated ${generatedAssignments.length} invigilation assignment(s) for all exam slots.`);
    } finally {
      setGenerating(false);
    }
  };

  const handleSendMails = async () => {
    if (assignments.length === 0) {
      toast.error('Generate assignments first.');
      return;
    }

    setShowMailStatus(true);
    const serviceStatus = await checkMailService();
    if (!serviceStatus.running) {
      toast.error('Mail API is not running. Start `npm run mail-api` from the project folder.');
      return;
    }

    if (!serviceStatus.smtpConfigured && !hasManualSmtpConfig) {
      toast.error('Enter sender email settings below before sending mails.');
      return;
    }

    setSending(true);
    try {
      const endpoints = buildApiEndpoints('/api/invigilation/send-mails');
      let result:
        | {
            sent: number;
            failed: number;
            failures?: string[];
            sentAssignmentIds?: string[];
          }
        | null = null;
      let lastError: Error | null = null;

      for (const endpoint of endpoints) {
        try {
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assignments,
              smtpConfig: hasManualSmtpConfig
                ? {
                    username: smtpSettings.senderEmail.trim(),
                    password: smtpSettings.password,
                    from: smtpSettings.senderEmail.trim(),
                  }
                : undefined,
            }),
          });

          const raw = await response.text();
          const payload = raw ? (JSON.parse(raw) as { error?: string; sent: number; failed: number; failures?: string[]; sentAssignmentIds?: string[] }) : { sent: 0, failed: 0 };

          if (!response.ok) {
            throw new Error(payload.error || 'Failed to send emails.');
          }

          result = payload;
          break;
        } catch (error) {
          lastError = error instanceof Error ? error : new Error('Failed to send emails.');
        }
      }

      if (!result) {
        throw lastError ?? new Error('Unable to reach the mail service.');
      }

      if (result.sent === 0 && result.failed > 0) {
        throw new Error(
          Array.isArray(result.failures) && result.failures.length > 0
            ? result.failures[0]
            : 'Failed to send emails.'
        );
      }

      const sentAssignmentIds = new Set(Array.isArray(result.sentAssignmentIds) ? result.sentAssignmentIds : []);
      const updatedAssignments = assignments.map((assignment) => ({
        ...assignment,
        emailSent: sentAssignmentIds.has(assignment.id) ? true : assignment.emailSent,
      }));

      setAssignments(updatedAssignments);
      sessionStorage.setItem(ASSIGNMENT_STORAGE_KEY, JSON.stringify(updatedAssignments));
      toast.success(`Faculty emailed: ${result.sent}. Failed: ${result.failed}.`);
      if (Array.isArray(result.failures) && result.failures.length > 0) {
        toast.error(result.failures.slice(0, 2).join(' | '));
      }
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? error.message : 'Unable to send mails.';
      toast.error(message);
    } finally {
      setSending(false);
    }
  };

  const handleDownloadSignatureSheet = async () => {
    if (filteredAssignments.length === 0) {
      toast.error('No assignments found for the selected filters.');
      return;
    }

    try {
      const blob = await generateInvigilationSignatureDocument(
        filteredAssignments,
        selectedDateLabel,
        selectedTimeLabel
      );
      downloadBlobSafely(
        blob,
        `Invigilation_Signature_${selectedDateLabel.replace(/[\\/]/g, '-')}_${selectedTimeLabel.replace(/[: ]/g, '-')}.docx`,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      toast.success('Signature sheet downloaded.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to generate signature sheet.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <Button variant="ghost" onClick={() => navigate('/architecture')} className="gap-2">
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <img src={APP_LOGO_PATH} alt="Logo" className="h-10 w-auto object-contain sm:h-12" />
            </div>
            <h1 className="text-xl font-bold text-navy-900 sm:text-2xl">Exam Invigilation</h1>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <Card className="shadow-md">
            <CardHeader>
              <CardTitle>Generate Invigilation</CardTitle>
              <CardDescription>
                Faculty is uploaded manually. Date, time, and classrooms are pulled automatically from the seating arrangement output, and assignment generation covers all exam slots at once.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">Exam Date</label>
                  <Select value={selectedDate} onValueChange={setSelectedDate}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select date" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_DATES}>All Dates</SelectItem>
                      {uniqueDates.map((date) => (
                        <SelectItem key={date} value={date}>
                          {date}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">Exam Time</label>
                  <Select value={selectedTime} onValueChange={setSelectedTime}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select time" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_TIMES}>All Times</SelectItem>
                      {availableTimes.map((time) => (
                        <SelectItem key={time} value={time}>
                          {time}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {showMailStatus ? (
                <div
                  className={`rounded-lg border px-4 py-3 text-sm ${
                    mailService.status === 'ready' && mailService.smtpConfigured
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : mailService.status === 'ready'
                        ? 'border-amber-200 bg-amber-50 text-amber-700'
                        : 'border-red-200 bg-red-50 text-red-700'
                  }`}
                >
                  {mailService.message}
                </div>
              ) : null}

              <div className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="mb-3">
                  <div className="text-sm font-semibold text-navy-900">Sender Mail Settings</div>
                  <div className="text-xs text-gray-500">
                    Recipient emails are taken automatically from the uploaded faculty file for the assigned faculty only. Enter the sender mail once, then the system will send each assigned faculty their invigilation date, time, and classroom details. For Gmail, use a 16-digit App Password after enabling 2-Step Verification, not your normal Gmail password.
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">Sender Email</label>
                    <input
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                      value={smtpSettings.senderEmail}
                      onChange={(event) => setSmtpSettings((current) => ({ ...current, senderEmail: event.target.value }))}
                      placeholder="yourmail@gmail.com"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">App Password</label>
                    <input
                      type="password"
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                      value={smtpSettings.password}
                      onChange={(event) => setSmtpSettings((current) => ({ ...current, password: event.target.value }))}
                      placeholder="16-digit Gmail App Password"
                    />
                    <div className="mt-1 text-[11px] text-gray-500">If Gmail shows the password in groups with spaces, you can paste it directly.</div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-dashed border-gray-300 p-5">
                <label className="block cursor-pointer text-center">
                  <Upload className="mx-auto mb-2 h-8 w-8 text-gray-400" />
                  <div className="text-sm font-medium text-gray-700">
                    {facultyFile ? facultyFile.name : 'Upload Faculty Excel File'}
                  </div>
                  <div className="mt-1 text-xs text-gray-500">Required columns: Faculty Name, Email</div>
                  <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFacultyFileChange} />
                </label>
              </div>

              <div className="grid gap-3 rounded-lg bg-gray-50 p-4 text-sm text-gray-700 sm:grid-cols-4">
                <div>
                  <div className="font-semibold text-navy-900">Faculty Loaded</div>
                  <div>{facultyMembers.length}</div>
                </div>
                <div>
                  <div className="font-semibold text-navy-900">Classrooms in View</div>
                  <div>{selectedRooms.length}</div>
                </div>
                <div>
                  <div className="font-semibold text-navy-900">Assignments in View</div>
                  <div>{filteredAssignments.length}</div>
                </div>
                <div>
                  <div className="font-semibold text-navy-900">Selected Filters</div>
                  <div>{selectedDateLabel && selectedTimeLabel ? `${selectedDateLabel} | ${selectedTimeLabel}` : 'Not selected'}</div>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row">
                <Button onClick={handleGenerateAssignments} disabled={generating} className="flex-1 bg-primary hover:bg-primary/90">
                  {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Generate Assignment
                </Button>
                <Button onClick={handleSendMails} disabled={sending || assignments.length === 0} variant="outline" className="flex-1">
                  {sending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Mail className="mr-2 h-4 w-4" />}
                  Send Mails
                </Button>
                <Button onClick={handleDownloadSignatureSheet} disabled={assignments.length === 0} variant="outline" className="flex-1">
                  <Download className="mr-2 h-4 w-4" />
                  Signature Sheet
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="shadow-md">
            <CardHeader>
              <CardTitle>Fetched Classroom Details</CardTitle>
              <CardDescription>
                These rooms come directly from the seating arrangement generated for the selected filters.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {selectedRooms.length === 0 ? (
                <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">No classrooms found for the selected filters.</div>
              ) : (
                selectedRooms.map((room) => (
                  <div key={`${room.date}-${room.time}-${room.classroom}`} className="rounded-lg border border-gray-200 p-4">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                      <div className="font-semibold text-navy-900">{room.classroom}</div>
                      <div className="text-xs text-gray-500">
                        {room.date} | {room.time}
                      </div>
                    </div>
                    <div className="mt-1 text-sm text-gray-600">Capacity: {room.capacity}</div>
                    <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
                      <div>
                        <div className="font-medium text-gray-700">SET A</div>
                        <div className="whitespace-pre-line text-gray-600">{room.setA || '-'}</div>
                      </div>
                      <div>
                        <div className="font-medium text-gray-700">SET B</div>
                        <div className="whitespace-pre-line text-gray-600">{room.setB || '-'}</div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="mt-6 shadow-md">
          <CardHeader>
            <CardTitle>Assignment Preview</CardTitle>
            <CardDescription>
              Generated faculty duties for the selected filters. Choose `All Dates` and `All Times` to download one Word file grouped date-wise and time-wise.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filteredAssignments.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">No assignments generated yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300 text-sm">
                  <thead>
                    <tr className="bg-gray-100 text-left">
                      <th className="border border-gray-300 px-3 py-2">Date</th>
                      <th className="border border-gray-300 px-3 py-2">Time</th>
                      <th className="border border-gray-300 px-3 py-2">Faculty Name</th>
                      <th className="border border-gray-300 px-3 py-2">Classroom Name</th>
                      <th className="border border-gray-300 px-3 py-2">SET A</th>
                      <th className="border border-gray-300 px-3 py-2">SET B</th>
                      <th className="border border-gray-300 px-3 py-2">Mail Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredAssignments.map((assignment) => (
                      <tr key={assignment.id}>
                        <td className="border border-gray-300 px-3 py-2">{assignment.date}</td>
                        <td className="border border-gray-300 px-3 py-2">{assignment.time}</td>
                        <td className="border border-gray-300 px-3 py-2">
                          <div className="font-medium text-navy-900">{assignment.facultyName}</div>
                          <div className="text-xs text-gray-500">{assignment.facultyEmail}</div>
                        </td>
                        <td className="border border-gray-300 px-3 py-2">{assignment.classroom}</td>
                        <td className="whitespace-pre-line border border-gray-300 px-3 py-2">{assignment.setA || '-'}</td>
                        <td className="whitespace-pre-line border border-gray-300 px-3 py-2">{assignment.setB || '-'}</td>
                        <td className="border border-gray-300 px-3 py-2">{assignment.emailSent ? 'Sent' : 'Pending'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="mt-6 shadow-md">
          <CardHeader>
            <CardTitle>Assigned Faculty Summary</CardTitle>
            <CardDescription>
              After assignment generation, each faculty member and all their invigilation slots are visible here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {assignedFacultySummary.length === 0 ? (
              <div className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">No faculty assignments available yet.</div>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {assignedFacultySummary.map((faculty) => (
                  <div key={faculty.key} className="rounded-lg border border-gray-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-semibold text-navy-900">{faculty.facultyName}</div>
                        <div className="text-sm text-gray-500">{faculty.facultyEmail}</div>
                      </div>
                      <div className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                        {faculty.dutyCount} duty{faculty.dutyCount === 1 ? '' : 'ies'}
                      </div>
                    </div>
                    <div className="mt-3 space-y-2 text-sm text-gray-700">
                      {faculty.slots.map((slot) => (
                        <div key={`${faculty.key}-${slot}`} className="rounded-md bg-gray-50 px-3 py-2">
                          {slot}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
