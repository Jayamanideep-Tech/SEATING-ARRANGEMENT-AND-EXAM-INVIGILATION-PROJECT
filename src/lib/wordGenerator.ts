import {
  Document,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  AlignmentType,
  VerticalAlign,
  BorderStyle,
  ImageRun,
  PageOrientation,
  TableLayoutType,
  HeightRule,
  TextDirection,
  VerticalMergeType,
} from 'docx';
import { SeatingArrangement, AttendanceSheet, FeedbackReportRow } from '@/types';
import { APP_LOGO_PATH } from '@/constants/branding';

export const generateArchitectureDocument = async (
  arrangement: SeatingArrangement,
  logoUrl: string,
  includeSetName: boolean = true
): Promise<Blob> => {
  const architecturePage = {
    orientation: PageOrientation.PORTRAIT,
    size: {
      width: 11906,
      height: 16838,
    },
    margin: {
      top: 300,
      right: 300,
      bottom: 300,
      left: 300,
    },
  };

  // Fetch logo and keep export resilient if image loading fails
  let logoArrayBuffer: ArrayBuffer | null = null;
  try {
    const logoResponse = await fetch(logoUrl);
    const logoBlob = await logoResponse.blob();
    logoArrayBuffer = await logoBlob.arrayBuffer();
  } catch {
    logoArrayBuffer = null;
  }

  try {
    const doc = new Document({
      sections: [{
        properties: {
          page: {
            orientation: architecturePage.orientation,
            size: architecturePage.size,
            margin: architecturePage.margin,
          },
        },
        children: [
          createArchitectureSinglePageLayout(arrangement, logoArrayBuffer, architecturePage, includeSetName),
        ],
      }],
    });

    return await Packer.toBlob(doc);
  } catch (error) {
    console.error('Primary architecture layout failed, using fallback layout:', error);

    const fallbackDoc = new Document({
      sections: [{
        properties: {
          page: {
            orientation: architecturePage.orientation,
            size: architecturePage.size,
            margin: architecturePage.margin,
          },
        },
        children: [
          createArchitectureSinglePageLayout(arrangement, logoArrayBuffer, architecturePage, includeSetName),
        ],
      }],
    });

    return await Packer.toBlob(fallbackDoc);
  }
};

const loadLogoArrayBuffer = async (logoUrl: string): Promise<ArrayBuffer | null> => {
  try {
    const logoResponse = await fetch(logoUrl);
    const logoBlob = await logoResponse.blob();
    return await logoBlob.arrayBuffer();
  } catch {
    return null;
  }
};

const createLogoParagraph = (logoArrayBuffer: ArrayBuffer | null, width = 220, height = 70): Paragraph | null => {
  if (!logoArrayBuffer) {
    return null;
  }

  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 120 },
    children: [
      new ImageRun({
        data: logoArrayBuffer,
        transformation: { width, height },
      }),
    ],
  });
};

const createSeatingTable = (
  arrangement: SeatingArrangement,
  options: { availableTableHeightTwips: number; includeSetName: boolean }
): Table => {
  const rows: TableRow[] = [];
  const rotatedSeats = rotateSeatsForSinglePage(arrangement.seats);
  const tableColumns = rotatedSeats[0]?.length || arrangement.columns;
  const tableRows = Math.max(rotatedSeats.length, 1);
  const columnWidth = Math.floor(100 / tableColumns);
  const availableTableHeightTwips = Math.max(2200, options.availableTableHeightTwips);
  const rowHeightTwips = Math.max(100, Math.floor((availableTableHeightTwips - 40) / tableRows));
  const seatFontSize = Math.max(8, Math.min(20, Math.floor(rowHeightTwips / 75)));
  const prnFontSize = Math.max(7, seatFontSize - 1);
  const branchFontSize = Math.max(6, seatFontSize - 2);

  rotatedSeats.forEach(row => {
    const cells: TableCell[] = [];
    
    row.forEach(seat => {
      cells.push(
        new TableCell({
          width: { size: columnWidth, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
          margins: {
            top: 20,
            right: 20,
            bottom: 20,
            left: 20,
          },
          children: [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 10 },
              children: [
                new TextRun({
                  text: `Seat ${seat.seatNumber}`,
                  size: seatFontSize,
                  bold: true,
                  color: '2563EB',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              wordWrap: false,
              spacing: { before: 0, after: 10 },
              children: [
                new TextRun({
                  text: seat.prn,
                  size: prnFontSize,
                  bold: true,
                  color: '1E3A8A',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 0, after: 0 },
              children: [
                new TextRun({
                  text: seat.branch || '',
                  size: branchFontSize,
                  bold: true,
                  color: '374151',
                }),
              ],
            }),
            ...(options.includeSetName
              ? [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { before: 0, after: 0 },
                    children: [
                      new TextRun({
                        text: seat.setName || 'Set A',
                        size: Math.max(6, branchFontSize - 1),
                        bold: true,
                        color: '7C3AED',
                      }),
                    ],
                  }),
                ]
              : []),
          ],
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            left: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            right: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
          },
        })
      );
    });

    // Fill remaining columns if row is incomplete
    while (cells.length < tableColumns) {
      cells.push(
        new TableCell({
          width: { size: columnWidth, type: WidthType.PERCENTAGE },
          textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
          margins: {
            top: 20,
            right: 20,
            bottom: 20,
            left: 20,
          },
          children: [new Paragraph('')],
          borders: {
            top: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            bottom: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            left: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
            right: { style: BorderStyle.SINGLE, size: 6, color: 'D1D5DB' },
          },
        })
      );
    }

    rows.push(
      new TableRow({
        cantSplit: true,
        height: {
          value: rowHeightTwips,
          rule: HeightRule.EXACT,
        },
        children: cells,
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    cellSpacing: 0,
    rows,
  });
};

const createArchitectureSinglePageLayout = (
  arrangement: SeatingArrangement,
  logoArrayBuffer: ArrayBuffer | null,
  architecturePage: {
    size: { width: number; height: number };
    margin: { top: number; right: number; bottom: number; left: number };
  },
  includeSetName: boolean
): Table => {
  const contentHeightTwips =
    architecturePage.size.height - architecturePage.margin.top - architecturePage.margin.bottom;

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        cantSplit: true,
        height: {
          value: contentHeightTwips,
          rule: HeightRule.EXACT,
        },
        children: [
          new TableCell({
            width: { size: 7, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 60, right: 40, bottom: 60, left: 40 },
            children: [
              ...(logoArrayBuffer
                ? [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new ImageRun({
                          data: logoArrayBuffer,
                          transformation: {
                            width: 300,
                            height: 70,
                            rotation: 270,
                          },
                        }),
                      ],
                    }),
                  ]
                : [
                    new Paragraph({
                      alignment: AlignmentType.CENTER,
                      children: [
                        new TextRun({
                          text: 'SANDIP UNIVERSITY',
                          bold: true,
                          size: 20,
                          color: '000000',
                        }),
                      ],
                    }),
                  ]),
            ],
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
          }),
          new TableCell({
            width: { size: 5, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
            margins: { top: 60, right: 4, bottom: 60, left: 4 },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { before: 0, after: 0 },
                children: [
                  new TextRun({
                    text: `Classroom: ${arrangement.classroom}   Date: ${arrangement.date}   Time: ${arrangement.time}`,
                    bold: true,
                    size: 14,
                    color: '000000',
                  }),
                ],
              }),
            ],
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
          }),
          new TableCell({
            width: { size: 88, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: { top: 0, right: 0, bottom: 0, left: 60 },
            children: [
              createSeatingTable(arrangement, {
                availableTableHeightTwips: contentHeightTwips - 20,
                includeSetName,
              }),
            ],
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
          }),
        ],
      }),
    ],
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
  });
};

const rotateSeatsForSinglePage = (seats: SeatingArrangement['seats']): SeatingArrangement['seats'] => {
  const rowCount = seats.length;
  const colCount = Math.max(...seats.map(row => row.length), 0);
  const rotated: SeatingArrangement['seats'] = [];

  for (let rowIndex = 0; rowIndex < colCount; rowIndex++) {
    const newRow = [];
    for (let colIndex = 0; colIndex < rowCount; colIndex++) {
      const seat = seats[colIndex]?.[rowIndex];
      if (seat) {
        newRow.push(seat);
      }
    }
    rotated.push(newRow);
  }

  // For Word architecture export, render seat flow from bottom to top.
  return rotated.reverse();
};

const createArchitectureHeaderTable = (arrangement: SeatingArrangement): Table => {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 70, type: WidthType.PERCENTAGE },
            shading: { fill: '1E3A8A', color: 'auto' },
            margins: { top: 80, right: 120, bottom: 40, left: 120 },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `Classroom: ${arrangement.classroom}`,
                    bold: true,
                    size: 34,
                    color: 'FFFFFF',
                  }),
                ],
              }),
              new Paragraph({
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: `Branches: ${arrangement.branches?.join(' & ') || 'N/A'}`,
                    size: 24,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            shading: { fill: '1E3A8A', color: 'auto' },
            margins: { top: 80, right: 120, bottom: 40, left: 120 },
            borders: {
              top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
              right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${arrangement.date} | ${arrangement.time}`,
                    size: 24,
                    color: 'FFFFFF',
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
    borders: {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
  });
};

const createSeatingTableFallback = (arrangement: SeatingArrangement): Table => {
  const rows: TableRow[] = [];
  const rotatedSeats = rotateSeatsForSinglePage(arrangement.seats);
  const tableColumns = rotatedSeats[0]?.length || arrangement.columns;
  const columnWidth = Math.floor(100 / tableColumns);

  rotatedSeats.forEach(row => {
    const cells: TableCell[] = row.map(seat =>
      new TableCell({
        width: { size: columnWidth, type: WidthType.PERCENTAGE },
        verticalAlign: VerticalAlign.CENTER,
        textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
        margins: {
          top: 30,
          right: 40,
          bottom: 30,
          left: 40,
        },
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 30 },
            children: [
              new TextRun({
                text: `Seat ${seat.seatNumber}`,
                bold: true,
                size: 18,
                color: '2563EB',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            wordWrap: false,
            children: [
              new TextRun({
                text: seat.prn,
                bold: true,
                size: 18,
                color: '1E3A8A',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new TextRun({
                text: seat.branch || '',
                bold: true,
                size: 18,
                color: '374151',
              }),
            ],
          }),
        ],
      })
    );

    while (cells.length < tableColumns) {
      cells.push(
        new TableCell({
          width: { size: columnWidth, type: WidthType.PERCENTAGE },
          textDirection: TextDirection.BOTTOM_TO_TOP_LEFT_TO_RIGHT,
          children: [new Paragraph('')],
        })
      );
    }

    rows.push(new TableRow({ children: cells }));
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows,
  });
};

export const generateAttendanceDocument = async (
  sheets: AttendanceSheet[],
  logoUrl: string
): Promise<Blob> => {
  // Fetch logo
  const logoResponse = await fetch(logoUrl);
  const logoBlob = await logoResponse.blob();
  const logoArrayBuffer = await logoBlob.arrayBuffer();

  const STUDENTS_PER_PAGE = 20;
  const sections = sheets.flatMap((sheet) => {
    const totalStudents = sheet.students.length;
    const chunks: AttendanceSheet['students'][] = [];

    for (let i = 0; i < sheet.students.length; i += STUDENTS_PER_PAGE) {
      chunks.push(sheet.students.slice(i, i + STUDENTS_PER_PAGE));
    }

    const hasMultipleSets = sheet.includeSetNameColumn ?? (new Set(sheet.students.map(student => student.setName).filter(Boolean)).size > 1);

    return chunks.map((studentsChunk) => ({
      properties: {},
      children: [
        // Logo
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              data: logoArrayBuffer,
              transformation: {
                width: 500,
                height: 100,
              },
            }),
          ],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: 'STUDENT ATTENDANCE SHEET',
              bold: true,
              size: 24,
            }),
          ],
        }),
        // Details table (repeated on every page)
        createDetailsTable(sheet),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
        // Attendance table (20 rows max per page)
        createAttendanceTable(studentsChunk, hasMultipleSets),
        new Paragraph({ spacing: { after: 60 }, children: [] }),
        // Footer with statistics
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: `Present: ________    Absent: ________    Total: ${totalStudents}`,
              size: 20,
            }),
          ],
        }),
        new Paragraph({ spacing: { after: 40 }, children: [] }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          children: [
            new TextRun({
              text: 'Invigilator Signature: ____________________',
              size: 20,
            }),
          ],
        }),
      ],
    }));
  });

  const doc = new Document({ sections });
  return await Packer.toBlob(doc);
};

const createDetailsTable = (sheet: AttendanceSheet): Table => {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 30, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun({ text: 'Programme Name:', bold: true })] })],
          }),
          new TableCell({
            width: { size: 70, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun({ text: sheet.branch })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Subject Name:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.subjectName })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Course Code:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.courseCode })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Branch:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.branch })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Date:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.date })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Time & Session:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.time })] })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: 'Classroom:', bold: true })] })],
          }),
          new TableCell({
            children: [new Paragraph({ children: [new TextRun({ text: sheet.classroom })] })],
          }),
        ],
      }),
    ],
  });
};

const createAttendanceTable = (
  students: AttendanceSheet['students'],
  includeSetColumn: boolean
): Table => {
  const targetTableHeightTwips = 8000;
  const headerRowHeightTwips = 360;
  const fixedRowsPerPage = 20;
  const dataRowCount = fixedRowsPerPage;
  const dataRowHeightTwips = Math.max(
    280,
    Math.floor((targetTableHeightTwips - headerRowHeightTwips) / dataRowCount)
  );

  const headerCells: TableCell[] = [
    new TableCell({
      width: { size: includeSetColumn ? 8 : 10, type: WidthType.PERCENTAGE },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Sr No.', bold: true })] })],
    }),
    new TableCell({
      width: { size: includeSetColumn ? 25 : 30, type: WidthType.PERCENTAGE },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'PRN', bold: true })] })],
    }),
    new TableCell({
      width: { size: includeSetColumn ? 37 : 40, type: WidthType.PERCENTAGE },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Name', bold: true })] })],
    }),
  ];

  if (includeSetColumn) {
    headerCells.push(
      new TableCell({
        width: { size: 10, type: WidthType.PERCENTAGE },
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Set Name', bold: true })] })],
      })
    );
  }

  headerCells.push(
    new TableCell({
      width: { size: 20, type: WidthType.PERCENTAGE },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'Signature', bold: true })] })],
    })
  );

  const headerRow = new TableRow({
    height: {
      value: headerRowHeightTwips,
      rule: HeightRule.EXACT,
    },
    children: headerCells,
  });

  const dataRows = Array.from({ length: fixedRowsPerPage }, (_, rowIndex) => {
    const student = students[rowIndex];

    const rowCells: TableCell[] = [
      new TableCell({
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: student ? String(student.srNo) : '' })] })],
      }),
      new TableCell({
        children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: student?.prn ?? '' })] })],
      }),
      new TableCell({
        children: [new Paragraph({ children: [new TextRun({ text: student?.name ?? '' })] })],
      }),
    ];

    if (includeSetColumn) {
      rowCells.push(
        new TableCell({
          children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: student?.setName ?? 'Set A' })] })],
        })
      );
    }

    rowCells.push(new TableCell({ children: [new Paragraph({ children: [] })] }));

    return new TableRow({
      height: {
        value: dataRowHeightTwips,
        rule: HeightRule.EXACT,
      },
      children: rowCells,
    });
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows],
  });
};

export const generateSetsCountDocument = async (
  arrangements: SeatingArrangement[]
): Promise<Blob> => {
  const logoArrayBuffer = await loadLogoArrayBuffer(APP_LOGO_PATH);
  const logoParagraph = createLogoParagraph(logoArrayBuffer);
  const detailRowsMap = new Map<string, {
    date: string;
    time: string;
    branch: string;
    subject: string;
    setA: number;
    setB: number;
  }>();

  arrangements.forEach(arrangement => {
    arrangement.seats.flat().forEach(seat => {
      const key = `${arrangement.date}|${arrangement.time}|${seat.branch}|${seat.subjectName}`;
      if (!detailRowsMap.has(key)) {
        detailRowsMap.set(key, {
          date: arrangement.date,
          time: arrangement.time,
          branch: seat.branch,
          subject: seat.subjectName,
          setA: 0,
          setB: 0,
        });
      }

      const row = detailRowsMap.get(key)!;
      if (seat.setName === 'Set B') {
        row.setB += 1;
      } else {
        row.setA += 1;
      }
    });
  });

  const detailRows = Array.from(detailRowsMap.values()).sort((a, b) =>
    `${a.date}_${a.time}_${a.branch}_${a.subject}`.localeCompare(`${b.date}_${b.time}_${b.branch}_${b.subject}`)
  );

  const sessionTotalsMap = new Map<string, { date: string; time: string; totalStudents: number }>();
  detailRows.forEach(row => {
    const key = `${row.date}|${row.time}`;
    if (!sessionTotalsMap.has(key)) {
      sessionTotalsMap.set(key, { date: row.date, time: row.time, totalStudents: 0 });
    }
    sessionTotalsMap.get(key)!.totalStudents += row.setA + row.setB;
  });

  const detailTableRows: TableRow[] = [
    new TableRow({
      children: [
        createReportHeaderCell('Date'),
        createReportHeaderCell('Time'),
        createReportHeaderCell('Branch'),
        createReportHeaderCell('Subject'),
        createReportHeaderCell('Set A'),
        createReportHeaderCell('Set B'),
        createReportHeaderCell('Total'),
      ],
    }),
    ...detailRows.map(row => {
      const setAWithExtra = row.setA > 0 ? row.setA + 10 : 0;
      const setBWithExtra = row.setB > 0 ? row.setB + 10 : 0;
      const total = setAWithExtra + setBWithExtra;
      return new TableRow({
        children: [
          createReportCell(row.date),
          createReportCell(row.time),
          createReportCell(row.branch),
          createReportCell(row.subject),
          createReportCell(String(setAWithExtra), AlignmentType.CENTER),
          createReportCell(String(setBWithExtra), AlignmentType.CENTER),
          createReportCell(String(total), AlignmentType.CENTER),
        ],
      });
    }),
  ];

  const sessionTotalRows: TableRow[] = [
    new TableRow({
      children: [
        createReportHeaderCell('Date'),
        createReportHeaderCell('Time'),
        createReportHeaderCell('Total Students'),
      ],
    }),
    ...Array.from(sessionTotalsMap.values())
      .sort((a, b) => `${a.date}_${a.time}`.localeCompare(`${b.date}_${b.time}`))
      .map(row =>
        new TableRow({
          children: [
            createReportCell(row.date),
            createReportCell(row.time),
            createReportCell(String(row.totalStudents), AlignmentType.CENTER),
          ],
        })
      ),
  ];

  const finalTotal = Array.from(sessionTotalsMap.values()).reduce((sum, row) => sum + row.totalStudents, 0);

  const doc = new Document({
    sections: [{
      properties: {},
      children: [
        ...(logoParagraph ? [logoParagraph] : []),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'EXAM DEPARTMENT SETS COUNT REPORT', bold: true, size: 28 })] }),
        new Paragraph({ spacing: { after: 140 }, children: [] }),
        new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: detailTableRows }),
        new Paragraph({ spacing: { after: 160 }, children: [] }),
        new Paragraph({ children: [new TextRun({ text: 'Total Students Table (Date-Time wise)', bold: true, size: 22 })] }),
        new Paragraph({ spacing: { after: 120 }, children: [] }),
        new Table({ width: { size: 70, type: WidthType.PERCENTAGE }, rows: sessionTotalRows }),
        new Paragraph({ spacing: { after: 180 }, children: [] }),
        new Paragraph({ children: [new TextRun({ text: `Final Total (All Dates & Times): ${finalTotal}`, bold: true, size: 24 })] }),
        new Paragraph({ spacing: { after: 80 }, children: [] }),
        new Paragraph({ children: [new TextRun({ text: 'Total answer sheets required for all examinations.', bold: true })] }),
      ],
    }],
  });

  return await Packer.toBlob(doc);
};

export const generateClassroomPapersCountDocument = async (
  arrangements: SeatingArrangement[]
): Promise<Blob> => {
  const logoArrayBuffer = await loadLogoArrayBuffer(APP_LOGO_PATH);
  const logoParagraph = createLogoParagraph(logoArrayBuffer);
  const rowsByDate = new Map<string, {
    date: string;
    time: string;
    classroom: string;
    subjectName: string;
    branch: string;
    setA: number;
    setB: number;
  }[]>();

  arrangements.forEach(arrangement => {
    const grouped = new Map<string, { time: string; classroom: string; subjectName: string; branch: string; setA: number; setB: number }>();

    arrangement.seats.flat().forEach(seat => {
      const key = `${arrangement.time}|${arrangement.classroom}|${seat.subjectName}|${seat.branch}`;
      if (!grouped.has(key)) {
        grouped.set(key, {
          time: arrangement.time,
          classroom: arrangement.classroom,
          subjectName: seat.subjectName,
          branch: seat.branch,
          setA: 0,
          setB: 0,
        });
      }

      const row = grouped.get(key)!;
      if (seat.setName === 'Set B') {
        row.setB += 1;
      } else {
        row.setA += 1;
      }
    });

    if (!rowsByDate.has(arrangement.date)) {
      rowsByDate.set(arrangement.date, []);
    }
    rowsByDate.get(arrangement.date)!.push(...Array.from(grouped.values()).map(v => ({ date: arrangement.date, ...v })));
  });

  const sortedDates = Array.from(rowsByDate.keys()).sort((a, b) => a.localeCompare(b));

  const sections = sortedDates.map(date => {
    const dateRows = (rowsByDate.get(date) || []).sort((a, b) => `${a.time}_${a.classroom}_${a.branch}`.localeCompare(`${b.time}_${b.classroom}_${b.branch}`));
    const classroomTotalsByGroup = new Map<string, number>();

    dateRows.forEach(row => {
      const groupKey = `${row.time}|${row.classroom}`;
      classroomTotalsByGroup.set(groupKey, (classroomTotalsByGroup.get(groupKey) || 0) + row.setA + row.setB);
    });

    const groupProgress = new Map<string, number>();

    const tableRows: TableRow[] = [
      new TableRow({
        children: [
          createReportHeaderCell('Date'),
          createReportHeaderCell('Time'),
          createReportHeaderCell('Classroom'),
          createReportHeaderCell('Subject Name'),
          createReportHeaderCell('Branch'),
          createReportHeaderCell('Set A'),
          createReportHeaderCell('Set B'),
          createReportHeaderCell('Total'),
          createReportHeaderCell('Total Answer sheets for Students'),
        ],
      }),
      ...dateRows.map(row => {
        const totalCount = row.setA + row.setB;
        const groupKey = `${row.time}|${row.classroom}`;
        const currentGroupIndex = groupProgress.get(groupKey) || 0;
        groupProgress.set(groupKey, currentGroupIndex + 1);

        const totalAssignedStudentsCell =
          currentGroupIndex === 0
            ? new TableCell({
                verticalAlign: VerticalAlign.CENTER,
                verticalMerge: VerticalMergeType.RESTART,
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [new TextRun({ text: String(classroomTotalsByGroup.get(groupKey) || 0) })],
                  }),
                ],
              })
            : new TableCell({
                verticalMerge: VerticalMergeType.CONTINUE,
                children: [new Paragraph({ children: [] })],
              });

        return new TableRow({
          children: [
            createReportCell(row.date),
            createReportCell(row.time),
            createReportCell(row.classroom),
            createReportCell(row.subjectName),
            createReportCell(row.branch),
            createReportCell(String(row.setA), AlignmentType.CENTER),
            createReportCell(String(row.setB), AlignmentType.CENTER),
            createReportCell(String(totalCount), AlignmentType.CENTER),
            totalAssignedStudentsCell,
          ],
        });
      }),
    ];

    return {
      properties: {},
      children: [
        ...(logoParagraph ? [logoParagraph] : []),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `CLASSROOM QUESTION PAPERS COUNT - ${date}`, bold: true, size: 26 })] }),
        new Paragraph({ spacing: { after: 160 }, children: [] }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: tableRows,
        }),
      ],
    };
  });

  const doc = new Document({ sections });
  return await Packer.toBlob(doc);
};

export const generateFeedbackReportDocument = async (
  rows: FeedbackReportRow[],
  logoUrl: string
): Promise<Blob> => {
  let logoArrayBuffer: ArrayBuffer | null = null;
  try {
    const logoResponse = await fetch(logoUrl);
    const logoBlob = await logoResponse.blob();
    logoArrayBuffer = await logoBlob.arrayBuffer();
  } catch {
    logoArrayBuffer = null;
  }

  const tableRows: TableRow[] = [
    new TableRow({
      children: [
        createReportHeaderCell('Date'),
        createReportHeaderCell('Time'),
        createReportHeaderCell('Subject'),
        createReportHeaderCell('Branch'),
        createReportHeaderCell('Set Name'),
        createReportHeaderCell('Syllabus'),
        createReportHeaderCell('Without Syllabus'),
        createReportHeaderCell('Feedback'),
      ],
    }),
    ...rows.map((row) =>
      new TableRow({
        children: [
          createReportCell(row.date),
          createReportCell(row.time),
          createReportCell(row.subject),
          createReportCell(row.branch),
          createReportCell(row.setName),
          createReportCell(''),
          createReportCell(''),
          createReportCell(row.feedback || ''),
        ],
      })
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          ...(logoArrayBuffer
            ? [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { after: 180 },
                  children: [
                    new ImageRun({
                      data: logoArrayBuffer,
                      transformation: { width: 140, height: 70 },
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 180 },
            children: [new TextRun({ text: 'FEEDBACK REPORT', bold: true, size: 28 })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
        ],
      },
    ],
  });

  return await Packer.toBlob(doc);
};

const createReportHeaderCell = (text: string): TableCell =>
  new TableCell({
    children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, bold: true })] })],
  });

const createReportCell = (text: string, alignment: AlignmentType = AlignmentType.LEFT): TableCell =>
  new TableCell({
    children: [new Paragraph({ alignment, children: [new TextRun({ text })] })],
  });






