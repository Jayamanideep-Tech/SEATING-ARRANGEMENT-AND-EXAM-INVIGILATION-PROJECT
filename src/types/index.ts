export interface Student {
  prn: string;
  name: string;
  branch: string;
}

export interface ExamSession {
  date: string;
  time: string;
  courseName: string;
  subjectName: string;
  courseCode: string;
  branch: string;
}

export interface Classroom {
  classroom: string;
  capacity: number;
  rows: number;
  columns: number;
}

export interface SeatingArrangement {
  classroom: string;
  date: string;
  time: string;
  seats: SeatInfo[][];
  capacity: number;
  branches: string[]; // Two branches allocated to this classroom
  rows: number;
  columns: number;
}

export interface SeatInfo {
  prn: string;
  name: string;
  courseName: string;
  subjectName: string;
  courseCode: string;
  branch: string;
  seatNumber: number;
  setName?: 'Set A' | 'Set B';
}

export interface AttendanceSheet {
  classroom: string;
  date: string;
  time: string;
  branch: string;
  courseName: string;
  subjectName: string;
  courseCode: string;
  students: {
    srNo: number;
    prn: string;
    name: string;
    setName?: 'Set A' | 'Set B';
  }[];
}

export interface FileUploadState {
  studentFiles: File[];
  timetableFile: File | null;
  classroomFile: File | null;
}

export interface FeedbackReportRow {
  id: string;
  date: string;
  time: string;
  subject: string;
  branch: string;
  setName: string;
  feedback: string;
}

