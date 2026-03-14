import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, FileSpreadsheet, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { parseStudentFile, parseTimetableFile, parseClassroomFile } from '@/lib/excelParser';
import { generateSeatingArrangement } from '@/lib/seatingAlgorithm';
import { Student, ExamSession, Classroom, SeatingArrangement } from '@/types';
import { APP_LOGO_PATH } from '@/constants/branding';

export default function UploadPage() {
  const navigate = useNavigate();
  const [studentFiles, setStudentFiles] = useState<File[]>([]);
  const [timetableFiles, setTimetableFiles] = useState<File[]>([]);
  const [classroomFiles, setClassroomFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);

  const handleStudentFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setStudentFiles(Array.from(e.target.files));
    }
  };

  const handleTimetableFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setTimetableFiles(Array.from(e.target.files));
    }
  };

  const handleClassroomFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setClassroomFiles(Array.from(e.target.files));
    }
  };

  const handleGenerate = async () => {
    if (studentFiles.length === 0 || timetableFiles.length === 0 || classroomFiles.length === 0) {
      toast.error('Please upload all required files');
      return;
    }

    setLoading(true);

    try {
      // Parse all files
      const studentDataPromises = studentFiles.map(file => parseStudentFile(file));
      const studentDataArrays = await Promise.all(studentDataPromises);
      const allStudents: Student[] = studentDataArrays.flat();

      const timetablePromises = timetableFiles.map(file => parseTimetableFile(file));
      const timetableArrays = await Promise.all(timetablePromises);
      const timetable: ExamSession[] = timetableArrays.flat();

      const classroomPromises = classroomFiles.map(file => parseClassroomFile(file));
      const classroomArrays = await Promise.all(classroomPromises);
      const classrooms: Classroom[] = classroomArrays.flat();

      console.log('Parsed Students:', allStudents.length);
      console.log('Parsed Timetable:', timetable.length);
      console.log('Parsed Classrooms:', classrooms.length);

      // Generate seating arrangement
      const arrangements: SeatingArrangement[] = generateSeatingArrangement(
        allStudents,
        timetable,
        classrooms
      );

      console.log('Generated Arrangements:', arrangements.length);

      if (arrangements.length === 0) {
        toast.error('No seating arrangements could be generated. Please check your data.');
        setLoading(false);
        return;
      }

      // Store in session storage
      sessionStorage.setItem('seatingArrangements', JSON.stringify(arrangements));
      
      toast.success(`Generated seating for ${arrangements.length} classroom sessions`);
      navigate('/architecture');
    } catch (error: any) {
      console.error('Error generating seating:', error);
      toast.error(`Error: ${error.message || 'Failed to generate seating arrangement'}`);
      setLoading(false);
    }
  };
  const renderFileSummary = (files: File[]) => {
    if (files.length === 0) return null;

    return (
      <div className="mt-3">
        <p className="text-xs font-semibold text-navy-900 mb-1">Total files: {files.length}</p>
        <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
          {files.map((file, index) => (
            <p key={`${file.name}-${index}`} className="text-xs text-gray-600 truncate">
              - {file.name}
            </p>
          ))}
        </div>
      </div>
    );
  };
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3 sm:gap-4">
              <Button
                variant="ghost"
                onClick={() => navigate('/')}
                className="gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
              <img 
                src={APP_LOGO_PATH}
                alt="Logo" 
                className="h-10 w-auto object-contain sm:h-12"
              />
            </div>
            <h1 className="text-xl font-bold text-navy-900 sm:text-2xl">Upload Files</h1>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-6">
          {/* Student Details */}
          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                Student Details
              </CardTitle>
              <CardDescription>Upload one or more student files</CardDescription>
            </CardHeader>
            <CardContent>
              <label className="block">
                <div className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-5 text-center transition-colors hover:border-primary sm:p-6">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm text-gray-600">
                    {studentFiles.length > 0
                      ? `${studentFiles.length} file(s) selected`
                      : 'Click to upload Excel file(s)'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">PRN, Name, Branch</p>
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  multiple
                  className="hidden"
                  onChange={handleStudentFileChange}
                />
              </label>
              {renderFileSummary(studentFiles)}
            </CardContent>
          </Card>

          {/* Exam Timetable */}
          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                Exam Timetable
              </CardTitle>
              <CardDescription>Upload timetable file</CardDescription>
            </CardHeader>
            <CardContent>
              <label className="block">
                <div className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-5 text-center transition-colors hover:border-primary sm:p-6">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm text-gray-600">
                    {timetableFiles.length > 0
                      ? `${timetableFiles.length} file(s) selected`
                      : 'Click to upload Excel file(s)'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Date, Time, Subject, Course Code, Branch</p>
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  multiple
                  className="hidden"
                  onChange={handleTimetableFileChange}
                />
              </label>
              {renderFileSummary(timetableFiles)}
            </CardContent>
          </Card>

          {/* Classroom Load */}
          <Card className="border-2 hover:border-primary transition-colors">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-primary" />
                Classroom Load
              </CardTitle>
              <CardDescription>Upload classroom capacity file</CardDescription>
            </CardHeader>
            <CardContent>
              <label className="block">
                <div className="cursor-pointer rounded-lg border-2 border-dashed border-gray-300 p-5 text-center transition-colors hover:border-primary sm:p-6">
                  <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
                  <p className="text-sm text-gray-600">
                    {classroomFiles.length > 0
                      ? `${classroomFiles.length} file(s) selected`
                      : 'Click to upload Excel file(s)'}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">Classroom, Capacity, Rows, Columns</p>
                </div>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  multiple
                  className="hidden"
                  onChange={handleClassroomFileChange}
                />
              </label>
              {renderFileSummary(classroomFiles)}
            </CardContent>
          </Card>
        </div>

        {/* Generate Button */}
        <div className="flex justify-center">
          <Button
            onClick={handleGenerate}
            disabled={loading || studentFiles.length === 0 || timetableFiles.length === 0 || classroomFiles.length === 0}
            className="w-full max-w-md rounded-xl bg-navy-800 px-6 py-5 text-base font-semibold text-white shadow-lg transition-all hover:bg-navy-700 hover:shadow-xl sm:px-12 sm:py-6 sm:text-xl"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              'Generate Seating Arrangement'
            )}
          </Button>
        </div>

        {/* Instructions */}
        <div className="mt-8 rounded-lg bg-white p-5 shadow sm:mt-12 sm:p-6">
          <h3 className="text-lg font-semibold text-navy-900 mb-4">Instructions</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-start gap-2">
              <span className="text-primary font-bold">1.</span>
              Upload Student Details file(s) containing PRN, Name, and Branch columns
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary font-bold">2.</span>
              Upload Exam Timetable with Date, Time, Subject Name, Course Code, and Branch
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary font-bold">3.</span>
              Upload Classroom Load file with Classroom name, Capacity, Rows, and Columns
            </li>
            <li className="flex items-start gap-2">
              <span className="text-primary font-bold">4.</span>
              Click Generate to create optimized seating arrangements
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}



