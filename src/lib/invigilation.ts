import * as XLSX from 'xlsx';
import { FacultyMember, InvigilationAssignment, InvigilationRoom, SeatingArrangement } from '@/types';

const normalizeText = (value: unknown): string => String(value ?? '').trim();

const buildSetSummary = (arrangement: SeatingArrangement, setName: 'Set A' | 'Set B'): string => {
  const grouped = arrangement.seats
    .flat()
    .filter((seat) => (seat.setName ?? 'Set A') === setName)
    .reduce((map, seat) => {
      const key = `${seat.courseName}|${seat.subjectName}|${seat.branch}`;
      if (!map.has(key)) {
        map.set(key, {
          courseName: seat.courseName,
          subjectName: seat.subjectName,
          branch: seat.branch,
          count: 0,
        });
      }
      const item = map.get(key);
      if (item) {
        item.count += 1;
      }
      return map;
    }, new Map<string, { courseName: string; subjectName: string; branch: string; count: number }>());

  return Array.from(grouped.values())
    .map((item) => `${item.courseName || item.subjectName} - ${item.branch} (${item.count})`)
    .join('\n');
};

export const parseFacultyFile = async (file: File): Promise<FacultyMember[]> => {
  const data = await file.arrayBuffer();
  const workbook = XLSX.read(data);
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

  return rows
    .map((row, index) => ({
      id: index + 1,
      name: normalizeText(row['Faculty Name'] ?? row['faculty name'] ?? row['Faculty'] ?? row['faculty']),
      email: normalizeText(row.Email ?? row.email),
      department: normalizeText(row.Department ?? row.department),
    }))
    .filter((row) => row.name && row.email);
};

export const getInvigilationRooms = (
  arrangements: SeatingArrangement[],
  date: string,
  time: string
): InvigilationRoom[] =>
  arrangements
    .filter((arrangement) => arrangement.date === date && arrangement.time === time)
    .sort((a, b) => a.classroom.localeCompare(b.classroom))
    .map((arrangement, index) => ({
      id: index + 1,
      classroom: arrangement.classroom,
      date: arrangement.date,
      time: arrangement.time,
      capacity: arrangement.capacity,
      setA: buildSetSummary(arrangement, 'Set A'),
      setB: buildSetSummary(arrangement, 'Set B'),
    }));

export const buildInvigilationAssignments = (
  rooms: InvigilationRoom[],
  faculty: FacultyMember[]
): InvigilationAssignment[] => {
  return buildAssignmentsForRoomGroups([rooms], faculty);
};

const buildAssignmentsForRoomGroups = (
  roomGroups: InvigilationRoom[][],
  faculty: FacultyMember[]
): InvigilationAssignment[] => {
  if (roomGroups.length === 0 || faculty.length === 0) {
    return [];
  }

  const facultyLoad = new Map<number, number>();
  const usedBySlot = new Map<string, Set<number>>();
  const assignments: InvigilationAssignment[] = [];

  roomGroups.forEach((rooms) => {
    if (rooms.length === 0) {
      return;
    }

    const slotKey = `${rooms[0].date}|${rooms[0].time}`;
    let roomPointer = 0;
    const needed = Math.min(Math.max(rooms.length, faculty.length), rooms.length, faculty.length);

    for (let index = 0; index < needed; index += 1) {
      const room = rooms[roomPointer % rooms.length];
      roomPointer += 1;

      const usedFaculty = usedBySlot.get(slotKey) ?? new Set<number>();
      const available = faculty.filter((member) => !usedFaculty.has(member.id));
      if (available.length === 0) {
        break;
      }

      const firstPass = available.filter((member) => (facultyLoad.get(member.id) ?? 0) === 0);
      const pool = firstPass.length > 0 ? firstPass : available;
      const chosen = [...pool].sort((left, right) => {
        const loadDiff = (facultyLoad.get(left.id) ?? 0) - (facultyLoad.get(right.id) ?? 0);
        if (loadDiff !== 0) {
          return loadDiff;
        }
        return left.id - right.id;
      })[0];

      facultyLoad.set(chosen.id, (facultyLoad.get(chosen.id) ?? 0) + 1);
      usedFaculty.add(chosen.id);
      usedBySlot.set(slotKey, usedFaculty);

      assignments.push({
        id: `${slotKey}|${room.classroom}|${chosen.id}`,
        facultyId: chosen.id,
        facultyName: chosen.name,
        facultyEmail: chosen.email,
        facultyDepartment: chosen.department,
        classroom: room.classroom,
        date: room.date,
        time: room.time,
        capacity: room.capacity,
        setA: room.setA,
        setB: room.setB,
        emailSent: false,
      });
    }
  });

  return assignments;
};

export const buildInvigilationAssignmentsForAllSlots = (
  arrangements: SeatingArrangement[],
  faculty: FacultyMember[]
): InvigilationAssignment[] => {
  const slots = getInvigilationSlots(arrangements);
  const roomGroups = slots.map((slot) => getInvigilationRooms(arrangements, slot.date, slot.time));
  return buildAssignmentsForRoomGroups(roomGroups, faculty);
};

export const getInvigilationSlots = (arrangements: SeatingArrangement[]) =>
  Array.from(
    arrangements.reduce((map, arrangement) => {
      const key = `${arrangement.date}|${arrangement.time}`;
      if (!map.has(key)) {
        map.set(key, { key, date: arrangement.date, time: arrangement.time });
      }
      return map;
    }, new Map<string, { key: string; date: string; time: string }>())
      .values()
  ).sort((left, right) => `${left.date}_${left.time}`.localeCompare(`${right.date}_${right.time}`));
