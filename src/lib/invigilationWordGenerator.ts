import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { InvigilationAssignment } from '@/types';
import { APP_LOGO_PATH } from '@/constants/branding';

const ROWS_PER_PAGE = 15;
const PAGE_LAYOUT = {
  orientation: PageOrientation.PORTRAIT,
  size: {
    width: 11906,
    height: 16838,
  },
  margin: {
    top: 320,
    right: 320,
    bottom: 320,
    left: 320,
  },
};

const buildCell = (
  text: string,
  width: number,
  options?: {
    bold?: boolean;
    align?: AlignmentType;
    size?: number;
  }
) =>
  new TableCell({
    width: { size: width, type: WidthType.PERCENTAGE },
    verticalAlign: VerticalAlign.CENTER,
    margins: { top: 60, right: 60, bottom: 60, left: 60 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
      bottom: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
      left: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
      right: { style: BorderStyle.SINGLE, size: 1, color: '000000' },
    },
    children: (text || ' ')
      .split('\n')
      .map((line) => line.trim())
      .slice(0, 4)
      .map((line) =>
        new Paragraph({
          alignment: options?.align ?? AlignmentType.LEFT,
          spacing: { before: 0, after: 40 },
          children: [
            new TextRun({
              text: line || ' ',
              bold: options?.bold ?? false,
              size: options?.size ?? 16,
            }),
          ],
        })
      ),
  });

const compactSetText = (text: string) =>
  text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join(' | ');

const chunkAssignments = (items: InvigilationAssignment[]) => {
  const chunks: InvigilationAssignment[][] = [];
  for (let index = 0; index < items.length; index += ROWS_PER_PAGE) {
    chunks.push(items.slice(index, index + ROWS_PER_PAGE));
  }
  return chunks;
};

const buildAssignmentTable = (assignments: InvigilationAssignment[]) => {
  const rows = [
    new TableRow({
      tableHeader: true,
      height: {
        value: 520,
        rule: HeightRule.EXACT,
      },
      children: [
        buildCell('Faculty Name', 22, { bold: true, align: AlignmentType.CENTER, size: 18 }),
        buildCell('Classroom', 14, { bold: true, align: AlignmentType.CENTER, size: 18 }),
        buildCell('SET A', 24, { bold: true, align: AlignmentType.CENTER, size: 18 }),
        buildCell('SET B', 24, { bold: true, align: AlignmentType.CENTER, size: 18 }),
        buildCell('Signature', 16, { bold: true, align: AlignmentType.CENTER, size: 18 }),
      ],
    }),
    ...Array.from({ length: ROWS_PER_PAGE }, (_, rowIndex) => {
      const assignment = assignments[rowIndex];
      return new TableRow({
        cantSplit: true,
        height: {
          value: 650,
          rule: HeightRule.EXACT,
        },
        children: [
          buildCell(assignment?.facultyName ?? '', 22, { size: 16 }),
          buildCell(assignment?.classroom ?? '', 14, { size: 16, align: AlignmentType.CENTER }),
          buildCell(compactSetText(assignment?.setA ?? ''), 24, { size: 14 }),
          buildCell(compactSetText(assignment?.setB ?? ''), 24, { size: 14 }),
          buildCell('', 16),
        ],
      });
    }),
  ];

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows,
  });
};

export const generateInvigilationSignatureDocument = async (
  assignments: InvigilationAssignment[],
  selectedDateLabel: string,
  selectedTimeLabel: string
) => {
  const sortedAssignments = [...assignments].sort((left, right) =>
    `${left.date}_${left.time}_${left.classroom}_${left.facultyName}`.localeCompare(
      `${right.date}_${right.time}_${right.classroom}_${right.facultyName}`
    )
  );

  let logoArrayBuffer: ArrayBuffer | null = null;
  try {
    const response = await fetch(APP_LOGO_PATH);
    const blob = await response.blob();
    logoArrayBuffer = await blob.arrayBuffer();
  } catch {
    logoArrayBuffer = null;
  }

  const groupedAssignments = Array.from(
    sortedAssignments.reduce((map, assignment) => {
      const key = `${assignment.date}|${assignment.time}`;
      if (!map.has(key)) {
        map.set(key, []);
      }
      map.get(key)?.push(assignment);
      return map;
    }, new Map<string, InvigilationAssignment[]>())
  );

  const sections = groupedAssignments.flatMap(([key, slotAssignments]) => {
    const [date, time] = key.split('|');
    const slotLabel = `Date: ${date}   Time: ${time}`;
    const pages = chunkAssignments(slotAssignments);

    return pages.map((pageAssignments, pageIndex) => ({
      properties: {
        page: {
          orientation: PAGE_LAYOUT.orientation,
          size: PAGE_LAYOUT.size,
          margin: PAGE_LAYOUT.margin,
        },
      },
      children: [
        ...(logoArrayBuffer
          ? [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 120 },
                children: [
                  new ImageRun({
                    data: logoArrayBuffer,
                    transformation: {
                      width: 220,
                      height: 70,
                    },
                  }),
                ],
              }),
            ]
          : []),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 120 },
          children: [new TextRun({ text: 'Invigilation Signature Sheet', bold: true, size: 28 })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 80 },
          children: [new TextRun({ text: slotLabel, bold: true, size: 22 })],
        }),
        new Paragraph({
          alignment: AlignmentType.RIGHT,
          spacing: { after: 120 },
          children: [new TextRun({ text: `Page ${pageIndex + 1} of ${pages.length}`, size: 18 })],
        }),
        buildAssignmentTable(pageAssignments),
      ],
    }));
  });

  const doc = new Document({
    sections:
      sections.length > 0
        ? sections
        : [
            {
              properties: {
                page: {
                  orientation: PAGE_LAYOUT.orientation,
                  size: PAGE_LAYOUT.size,
                  margin: PAGE_LAYOUT.margin,
                },
              },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [new TextRun({ text: 'No invigilation assignments found.', bold: true })],
                }),
              ],
            },
          ],
  });

  return Packer.toBlob(doc);
};
