import * as XLSX from 'xlsx';
import { Student, ExamSession, Classroom } from '@/types';

export const parseStudentFile = async (file: File): Promise<Student[]> => {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(worksheet);

  return jsonData.map((row: any) => ({
    prn: String(row.PRN || row.prn || '').trim(),
    name: String(row.Name || row.name || '').trim(),
    branch: String(row.Branch || row.branch || '').trim().toUpperCase(),
  }));
};

export const parseTimetableFile = async (file: File): Promise<ExamSession[]> => {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(worksheet);

  return jsonData.map((row: any) => ({
    date: formatDate(row.Date || row.date),
    time: String(row.Time || row.time || '').trim(),
    courseName: String(row['Course Name'] || row['course name'] || row.CourseName || '').trim(),
    subjectName: String(row['Subject Name'] || row['subject name'] || row.SubjectName || '').trim(),
    courseCode: String(row['Course Code'] || row['course code'] || row.CourseCode || '').trim(),
    branch: String(row.Branch || row.branch || '').trim().toUpperCase(),
  }));
};

export const parseClassroomFile = async (file: File): Promise<Classroom[]> => {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const jsonData = XLSX.utils.sheet_to_json(worksheet);

  return jsonData.map((row: any) => ({
    classroom: String(row.Classroom || row.classroom || '').trim(),
    capacity: Number(row.Capacity || row.capacity || 0),
    rows: Number(row.Rows || row.rows || 0),
    columns: Number(row.Columns || row.columns || 0),
  }));
};

const formatDate = (dateValue: any): string => {
  if (!dateValue) return '';
  
  // If it's already a string in DD/MM/YYYY or DD-MM-YYYY format
  if (typeof dateValue === 'string') {
    return dateValue.trim();
  }
  
  // If it's an Excel serial date number
  if (typeof dateValue === 'number') {
    const date = XLSX.SSF.parse_date_code(dateValue);
    return `${String(date.d).padStart(2, '0')}/${String(date.m).padStart(2, '0')}/${date.y}`;
  }
  
  // If it's a Date object
  if (dateValue instanceof Date) {
    const day = String(dateValue.getDate()).padStart(2, '0');
    const month = String(dateValue.getMonth() + 1).padStart(2, '0');
    const year = dateValue.getFullYear();
    return `${day}/${month}/${year}`;
  }
  
  return String(dateValue);
};
