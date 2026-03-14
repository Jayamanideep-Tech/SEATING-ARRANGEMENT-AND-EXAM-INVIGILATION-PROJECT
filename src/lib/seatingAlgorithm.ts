import { Student, ExamSession, Classroom, SeatingArrangement, SeatInfo } from '@/types';

interface StudentWithSubject extends Student {
  courseName: string;
  subjectName: string;
  courseCode: string;
  date: string;
  time: string;
}

type SetName = 'Set A' | 'Set B';

export const generateSeatingArrangement = (
  students: Student[],
  timetable: ExamSession[],
  classrooms: Classroom[]
): SeatingArrangement[] => {
  const arrangements: SeatingArrangement[] = [];
  const classroomUsage: Map<string, Set<string>> = new Map();
  const lastSetByStudent = new Map<string, { date: string; setName: SetName }>();

  // Group timetable by date and time
  const sessionGroups = new Map<string, ExamSession[]>();

  timetable.forEach(session => {
    const key = `${session.date}_${session.time}`;
    if (!sessionGroups.has(key)) {
      sessionGroups.set(key, []);
    }
    sessionGroups.get(key)!.push(session);
  });

  // Process each session group in date-time order so "previous day set" logic is consistent.
  const sortedSessionGroups = Array.from(sessionGroups.entries()).sort(([keyA], [keyB]) =>
    compareSessionKeys(keyA, keyB)
  );

  sortedSessionGroups.forEach(([sessionKey, sessions]) => {
    const [date, time] = sessionKey.split('_');

    // Map students to their exam sessions
    const studentsForSession: StudentWithSubject[] = [];

    sessions.forEach(session => {
      const matchingStudents = students.filter(s => s.branch === session.branch);
      matchingStudents.forEach(student => {
        studentsForSession.push({
          ...student,
          courseName: session.courseName,
          subjectName: session.subjectName,
          courseCode: session.courseCode,
          date,
          time,
        });
      });
    });

    if (studentsForSession.length === 0) return;

    // Sort students by PRN to maintain serial order
    studentsForSession.sort((a, b) => a.prn.localeCompare(b.prn));

    // Remove duplicates based on PRN
    const uniqueStudentsMap = new Map<string, StudentWithSubject>();
    studentsForSession.forEach(student => {
      if (!uniqueStudentsMap.has(student.prn)) {
        uniqueStudentsMap.set(student.prn, student);
      }
    });
    const uniqueStudents = Array.from(uniqueStudentsMap.values());

    console.log(`\n=== Session: ${date} ${time} ===`);
    console.log(`Total students to seat: ${uniqueStudents.length}`);

    // Group students by branch and maintain PRN order within each branch
    const branchGroups = groupByBranch(uniqueStudents);
    const branchNames = Object.keys(branchGroups);

    console.log(`Available branches: ${branchNames.join(', ')}`);
    branchNames.forEach(branch => {
      console.log(`  ${branch}: ${branchGroups[branch].length} students`);
    });

    // Create queues for all branches
    const branchQueues: Map<string, StudentWithSubject[]> = new Map();
    branchNames.forEach(branch => {
      branchQueues.set(branch, [...branchGroups[branch]]);
    });

    const randomizedClassrooms = shuffleArray(classrooms);
    let randomClassroomPointer = 0;
    let totalSeatedStudents = 0;

    // Continue allocating until all students are seated or no more classrooms
    while (totalSeatedStudents < uniqueStudents.length) {
      // Pick next classroom from randomized order for this session
      let classroom: Classroom | null = null;
      while (randomClassroomPointer < randomizedClassrooms.length) {
        const testClassroom = randomizedClassrooms[randomClassroomPointer++];
        const usageKey = `${testClassroom.classroom}_${date}_${time}`;

        if (!classroomUsage.has(usageKey)) {
          classroom = testClassroom;
          classroomUsage.set(usageKey, new Set());
          break;
        }
      }

      if (!classroom) {
        console.warn(`No more available classrooms. ${uniqueStudents.length - totalSeatedStudents} students remain unassigned.`);
        break;
      }

      // Get available branches (branches that still have students)
      const availableBranches = branchNames.filter(branch => {
        const queue = branchQueues.get(branch);
        return queue && queue.length > 0;
      });

      if (availableBranches.length === 0) {
        console.warn('No more students to allocate.');
        break;
      }

      // Select up to TWO branches for this classroom
      const selectedBranches: string[] = [];
      const activeBranchQueues: StudentWithSubject[][] = [];

      // Start with first available branch
      if (availableBranches.length > 0) {
        selectedBranches.push(availableBranches[0]);
        activeBranchQueues.push(branchQueues.get(availableBranches[0])!);
      }

      // Add second branch if available
      if (availableBranches.length > 1) {
        selectedBranches.push(availableBranches[1]);
        activeBranchQueues.push(branchQueues.get(availableBranches[1])!);
      }

      // Allocate students to classroom with no same-BRANCH adjacency
      const allocatedStudents: StudentWithSubject[] = [];
      const maxSeats = classroom.capacity;
      let queueIndex = 0;

      // Use round-robin allocation alternating between active branches
      while (allocatedStudents.length < maxSeats) {
        // Before attempting allocation, check if any active queue is empty and needs replacement
        for (let i = 0; i < activeBranchQueues.length; i++) {
          if (activeBranchQueues[i].length === 0) {
            // Find the next available branch not already in this classroom
            const nextBranch = availableBranches.find(branch =>
              !selectedBranches.includes(branch) &&
              branchQueues.get(branch)!.length > 0
            );

            if (nextBranch) {
              const oldBranch = selectedBranches[i];
              selectedBranches[i] = nextBranch;
              activeBranchQueues[i] = branchQueues.get(nextBranch)!;
              console.log(`  Classroom ${classroom.classroom}: Branch ${oldBranch} exhausted, continuing with ${nextBranch}`);
            }
          }
        }

        let allocated = false;
        let attempts = 0;

        // Try to allocate from active branch queues using round-robin
        while (attempts < activeBranchQueues.length && !allocated) {
          const currentQueueIndex = queueIndex % activeBranchQueues.length;
          const queue = activeBranchQueues[currentQueueIndex];

          if (queue.length > 0) {
            const student = queue.shift()!;
            allocatedStudents.push(student);
            allocated = true;
            totalSeatedStudents++;
          }

          queueIndex++;
          attempts++;
        }

        // If no student could be allocated from any queue, stop for this classroom
        if (!allocated) {
          break;
        }
      }

      if (allocatedStudents.length === 0) {
        console.warn(`No students allocated to classroom ${classroom.classroom}`);
        break;
      }

      console.log(`Classroom ${classroom.classroom}: Seated ${allocatedStudents.length} students from branches: ${selectedBranches.join(', ')}`);

      // Arrange in dynamic grid based on classroom rows and columns
      const seatsGrid: SeatInfo[][] = [];
      const columns = classroom.columns;
      for (let i = 0; i < allocatedStudents.length; i += columns) {
        const row: SeatInfo[] = [];
        for (let j = 0; j < columns && (i + j) < allocatedStudents.length; j++) {
          const student = allocatedStudents[i + j];
          row.push({
            prn: student.prn,
            name: student.name,
            courseName: student.courseName,
            subjectName: student.subjectName,
            courseCode: student.courseCode,
            branch: student.branch,
            seatNumber: i + j + 1,
          });
        }
        seatsGrid.push(row);
      }

      assignSetsForRowColumns(seatsGrid, date, lastSetByStudent);

      // Get unique branches actually used in this classroom
      const actualBranches = Array.from(new Set(allocatedStudents.map(s => s.branch)));

      arrangements.push({
        classroom: classroom.classroom,
        date,
        time,
        seats: seatsGrid,
        capacity: classroom.capacity,
        branches: actualBranches,
        rows: classroom.rows,
        columns: classroom.columns,
      });
    }

    console.log(`Total students seated: ${totalSeatedStudents} / ${uniqueStudents.length}`);
    if (totalSeatedStudents < uniqueStudents.length) {
      console.warn(`${uniqueStudents.length - totalSeatedStudents} students could not be assigned due to insufficient classroom capacity`);
    }
  });

  return arrangements;
};

const groupByBranch = (students: StudentWithSubject[]): Record<string, StudentWithSubject[]> => {
  const groups: Record<string, StudentWithSubject[]> = {};

  students.forEach(student => {
    const key = student.branch;
    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(student);
  });

  return groups;
};

const assignSetsForRowColumns = (
  seatsGrid: SeatInfo[][],
  date: string,
  lastSetByStudent: Map<string, { date: string; setName: SetName }>
) => {
  const dateParityOffset = hashString(date) % 2;

  seatsGrid.forEach(row => {
    row.forEach((seat, colIndex) => {
      const leftSeat = colIndex > 0 ? row[colIndex - 1] : null;
      const rightSeat = colIndex < row.length - 1 ? row[colIndex + 1] : null;

      const sameAsLeft = !!leftSeat && leftSeat.subjectName === seat.subjectName && leftSeat.courseCode === seat.courseCode;
      const sameAsRight = !!rightSeat && rightSeat.subjectName === seat.subjectName && rightSeat.courseCode === seat.courseCode;
      let assignedSet: SetName;

      // If adjacent same-subject seating exists, alternate set names by column.
      if (sameAsLeft || sameAsRight) {
        assignedSet = (colIndex + dateParityOffset) % 2 === 0 ? 'Set A' : 'Set B';
      } else {
        // Non-adjacent seats use per-date student randomization.
        assignedSet = hashString(`${seat.prn}|${date}`) % 2 === 0 ? 'Set A' : 'Set B';
      }

      // Ensure a student does not keep the same set on consecutive dates.
      const previous = lastSetByStudent.get(seat.prn);
      if (previous && previous.date !== date && previous.setName === assignedSet) {
        assignedSet = assignedSet === 'Set A' ? 'Set B' : 'Set A';
      }

      seat.setName = assignedSet;
      lastSetByStudent.set(seat.prn, { date, setName: assignedSet });
    });
  });
};

const compareSessionKeys = (keyA: string, keyB: string): number => {
  const [dateA, timeA] = keyA.split('_');
  const [dateB, timeB] = keyB.split('_');
  const dateDiff = parseDateToTimestamp(dateA) - parseDateToTimestamp(dateB);
  if (dateDiff !== 0) {
    return dateDiff;
  }
  return parseTimeToMinutes(timeA) - parseTimeToMinutes(timeB);
};

const parseDateToTimestamp = (dateValue: string): number => {
  const normalized = dateValue.trim();
  const ddmmyyyy = normalized.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ddmmyyyy) {
    const [, day, month, year] = ddmmyyyy;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
  }

  const yyyymmdd = normalized.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
  if (yyyymmdd) {
    const [, year, month, day] = yyyymmdd;
    return new Date(Number(year), Number(month) - 1, Number(day)).getTime();
  }

  const parsed = new Date(normalized).getTime();
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
};

const parseTimeToMinutes = (timeValue: string): number => {
  const cleaned = timeValue.trim().toLowerCase();
  const match = cleaned.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (!match) {
    return 0;
  }

  let hours = Number(match[1]);
  const minutes = Number(match[2] || '0');
  const period = match[3];

  if (period === 'pm' && hours < 12) {
    hours += 12;
  } else if (period === 'am' && hours === 12) {
    hours = 0;
  }

  return hours * 60 + minutes;
};

const hashString = (value: string): number => {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
};

const shuffleArray = <T>(items: T[]): T[] => {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
};
