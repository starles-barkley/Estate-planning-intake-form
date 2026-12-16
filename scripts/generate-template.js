// Generates templates/estate_planning_template.docx
// Placeholders use [[field_name]] syntax to match docxtemplater config in server.js
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, HeadingLevel, AlignmentType, BorderStyle, ImageRun,
  ShadingType, VerticalAlign
} = require('/home/claude/.npm-global/lib/node_modules/docx');
const fs = require('fs');
const path = require('path');

const PAGE_WIDTH = 12240; // US Letter, DXA
const MARGIN = 720; // 0.5in
const USABLE_WIDTH = PAGE_WIDTH - MARGIN * 2; // 10800

const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const cellBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
const bottomLine = { style: BorderStyle.SINGLE, size: 4, color: '999999' };

function ph(name) {
  return new TextRun({ text: `[[${name}]]`, color: '2C5282' });
}

function labelCell(text, widthPct) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.DXA },
    borders: { ...cellBorders, bottom: bottomLine },
    verticalAlign: VerticalAlign.BOTTOM,
    margins: { top: 60, bottom: 60, left: 40, right: 80 },
    children: [new Paragraph({ children: [new TextRun({ text, bold: true, size: 18 })] })]
  });
}

function valueCell(fieldName, widthPct) {
  return new TableCell({
    width: { size: widthPct, type: WidthType.DXA },
    borders: { ...cellBorders, bottom: bottomLine },
    verticalAlign: VerticalAlign.BOTTOM,
    margins: { top: 60, bottom: 60, left: 40, right: 40 },
    children: [new Paragraph({ children: [ph(fieldName)] })]
  });
}

function blankRowSpacer() {
  return new Paragraph({ spacing: { after: 60 }, children: [] });
}

// Two-column (Client | Spouse) field table
function twoColTable(rows) {
  // rows: [{label, clientField, spouseField}]
  const header = new TableRow({
    children: [
      new TableCell({ width: { size: 2400, type: WidthType.DXA }, borders: cellBorders, children: [new Paragraph({ children: [] })] }),
      new TableCell({
        width: { size: 4200, type: WidthType.DXA }, borders: cellBorders,
        children: [new Paragraph({ children: [new TextRun({ text: 'Client', bold: true, size: 19, color: '2C5282' })] })]
      }),
      new TableCell({
        width: { size: 4200, type: WidthType.DXA }, borders: cellBorders,
        children: [new Paragraph({ children: [new TextRun({ text: "Client's Spouse", bold: true, size: 19, color: '2C5282' })] })]
      }),
    ]
  });
  const body = rows.map(r => new TableRow({
    children: [
      labelCell(r.label, 2400),
      valueCell(r.clientField, 4200),
      valueCell(r.spouseField, 4200)
    ]
  }));
  return new Table({ width: { size: USABLE_WIDTH, type: WidthType.DXA }, columnWidths: [2400, 4200, 4200], rows: [header, ...body] });
}

// Single-column label/value table (label | value spanning rest of width)
function fieldTable(rows) {
  const body = rows.map(r => new TableRow({
    children: [
      labelCell(r.label, 3000),
      valueCell(r.field, 7800)
    ]
  }));
  return new Table({ width: { size: USABLE_WIDTH, type: WidthType.DXA }, columnWidths: [3000, 7800], rows: body });
}

function sectionHeading(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 280, after: 120 },
    children: [new TextRun({ text, bold: true, color: '2C5282', size: 24 })]
  });
}

function subHeading(text) {
  return new Paragraph({
    spacing: { before: 160, after: 80 },
    children: [new TextRun({ text, bold: true, size: 20 })]
  });
}

function paraNote(text) {
  return new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text, italics: true, size: 18, color: '555555' })] });
}

function childBlock(n) {
  const p = `child${n}_`;
  return [
    subHeading(`Child ${n}`),
    fieldTable([
      { label: 'Name', field: `${p}name` },
      { label: 'Date of Birth', field: `${p}dob` },
      { label: 'Place of Birth', field: `${p}pob` },
      { label: 'Age', field: `${p}age` },
      { label: 'SSN', field: `${p}ssn` },
      { label: 'Address', field: `${p}address` },
      { label: 'Phone', field: `${p}phone` },
      { label: 'Occupation', field: `${p}occupation` },
      { label: "Spouse's Name", field: `${p}spouse_name` },
      { label: 'Names/Ages of Children', field: `${p}children_names_ages` },
      { label: 'Special Needs of this Child', field: `${p}special_needs` },
      { label: 'Adopted / Divorced / Separated', field: `${p}adopted_divorced_separated` },
    ]),
    blankRowSpacer()
  ];
}

const logoPath = path.join(__dirname, '..', 'public', 'coffman-seidenberger-logo.png');
const logoBuffer = fs.readFileSync(logoPath);

const children = [];

// Header: logo + date
children.push(new Paragraph({
  children: [new ImageRun({ data: logoBuffer, type: 'png', transformation: { width: 260, height: 74 } })]
}));
children.push(new Paragraph({
  spacing: { before: 120, after: 120 },
  children: [
    new TextRun({ text: 'Date: ', bold: true }),
    ph('intake_date')
  ]
}));
children.push(new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 240 },
  children: [new TextRun({ text: 'ESTATE PLANNING DATA SHEET', bold: true, size: 30 })]
}));

// I. CLIENTS
children.push(sectionHeading('I. Clients'));
children.push(twoColTable([
  { label: 'Name', clientField: 'client_name', spouseField: 'spouse_name' },
  { label: 'Occupation', clientField: 'client_occupation', spouseField: 'spouse_occupation' },
  { label: 'Date of Birth', clientField: 'client_dob', spouseField: 'spouse_dob' },
  { label: 'Place of Birth', clientField: 'client_pob', spouseField: 'spouse_pob' },
  { label: 'Home Address', clientField: 'client_home_address', spouseField: 'spouse_home_address' },
  { label: 'Telephone', clientField: 'client_telephone', spouseField: 'spouse_telephone' },
  { label: 'Bus. Telephone', clientField: 'client_bus_telephone', spouseField: 'spouse_bus_telephone' },
  { label: 'SSN', clientField: 'client_ssn', spouseField: 'spouse_ssn' },
]));
children.push(blankRowSpacer());
children.push(fieldTable([
  { label: 'Date/Place of Marriage', field: 'marriage_date_place' },
  { label: 'Length of Residence in this State', field: 'residence_length_state' },
  { label: 'Prior Residences During Marriage', field: 'prior_residences' },
  { label: 'Prior Marriages', field: 'prior_marriages' },
]));

// II. CHILDREN
children.push(sectionHeading('II. Children'));
children.push(paraNote('List up to four children below. Leave a block blank if not applicable.'));
for (let n = 1; n <= 4; n++) children.push(...childBlock(n));

// III. PREVIOUS WILLS / LIVING WILLS / POWERS OF ATTORNEY
children.push(sectionHeading('III. Previous Wills / Living Wills / Powers of Attorney'));
children.push(fieldTable([
  { label: 'Gifts client or spouse expects to make to any person or charity in any one year', field: 'gifts_description' },
]));
children.push(new Paragraph({
  spacing: { before: 100, after: 60 },
  children: [ph('existing_will_yn'), new TextRun({ text: '  Client or spouse has an executed Will or Trust Agreement on file (please attach a copy)', size: 18 })]
}));
children.push(new Paragraph({
  spacing: { after: 120 },
  children: [ph('existing_poa_yn'), new TextRun({ text: '  Client or spouse has an executed Power of Attorney / Durable Power of Attorney (please attach a copy)', size: 18 })]
}));

// IV. ASSETS
children.push(sectionHeading('IV. Assets'));

children.push(subHeading('1. Real Property'));
children.push(paraNote('We will need copies of all deeds to verify how title is held. Indicate the net value of each asset.'));
children.push(twoColTable([
  { label: 'Residence', clientField: 'client_residence_value', spouseField: 'spouse_residence_value' },
  { label: 'Recreational Property', clientField: 'client_recreational_value', spouseField: 'spouse_recreational_value' },
  { label: 'Investment Property', clientField: 'client_investment_value', spouseField: 'spouse_investment_value' },
]));
children.push(new Paragraph({
  spacing: { before: 100, after: 200 },
  children: [new TextRun({ text: 'Total Value of Real Property: ', bold: true }), ph('total_real_property_value')]
}));

children.push(subHeading('2. Publicly Traded Stocks & Bonds'));
children.push(paraNote('Details on each issue may be provided as an attachment (e.g. latest brokerage statement).'));
children.push(fieldTable([{ label: 'Details', field: 'stocks_bonds_details' }]));

children.push(subHeading('3. Closely Held Stock'));
children.push(fieldTable([{ label: 'Details', field: 'closely_held_stock_details' }]));

children.push(subHeading('4. Bank Accounts'));
children.push(paraNote('Attach copies of account statements or list below.'));
children.push(twoColTable([
  { label: 'Checking — Bank Name & Location', clientField: 'client_checking_bank', spouseField: 'spouse_checking_bank' },
  { label: 'Checking — Approx. Balance', clientField: 'client_checking_balance', spouseField: 'spouse_checking_balance' },
  { label: 'Savings — Bank Name & Location', clientField: 'client_savings_bank', spouseField: 'spouse_savings_bank' },
  { label: 'Savings — Approx. Balance', clientField: 'client_savings_balance', spouseField: 'spouse_savings_balance' },
  { label: 'CDs — Bank Name & Location', clientField: 'client_cd_bank', spouseField: 'spouse_cd_bank' },
  { label: 'CDs — Amount', clientField: 'client_cd_amount', spouseField: 'spouse_cd_amount' },
]));

children.push(subHeading('5. Life Insurance'));
children.push(twoColTable([
  { label: 'Company', clientField: 'client_ins_company', spouseField: 'spouse_ins_company' },
  { label: 'Face Amount', clientField: 'client_ins_face_amount', spouseField: 'spouse_ins_face_amount' },
  { label: 'Loans Outstanding on Policy', clientField: 'client_ins_loans', spouseField: 'spouse_ins_loans' },
  { label: 'Type (term, ordinary life, other)', clientField: 'client_ins_type', spouseField: 'spouse_ins_type' },
  { label: 'Owner of Policy', clientField: 'client_ins_owner', spouseField: 'spouse_ins_owner' },
  { label: 'Beneficiary 1', clientField: 'client_ins_beneficiary1', spouseField: 'spouse_ins_beneficiary1' },
  { label: 'Beneficiary 2', clientField: 'client_ins_beneficiary2', spouseField: 'spouse_ins_beneficiary2' },
]));

children.push(subHeading('6. Tangible Personal Property'));
children.push(fieldTable([
  { label: 'Jewelry', field: 'jewelry' },
  { label: 'Antiques', field: 'antiques' },
  { label: 'Art Objects', field: 'art_objects' },
  { label: 'Automobiles', field: 'automobiles' },
  { label: 'Boats', field: 'boats' },
  { label: 'Stamps, Coins or Other Collections', field: 'collections' },
]));

children.push(subHeading('7. Employee Benefit Plans'));
children.push(twoColTable([
  { label: 'Interest in employee benefit plans', clientField: 'client_benefit_plans', spouseField: 'spouse_benefit_plans' },
]));

// V. ADVISORS
children.push(sectionHeading('V. Advisors'));
children.push(fieldTable([
  { label: 'Physician', field: 'physician_name' },
  { label: 'Physician — Address / Phone', field: 'physician_contact' },
  { label: 'Dentist', field: 'dentist_name' },
  { label: 'Dentist — Address / Phone', field: 'dentist_contact' },
  { label: 'Priest, Minister, Rabbi or Other Religious Counselor', field: 'clergy_name' },
  { label: 'Religious Counselor — Address / Phone', field: 'clergy_contact' },
]));

// Attorney use only
children.push(new Paragraph({ spacing: { before: 280 }, children: [new TextRun({ text: '\u2014'.repeat(40), color: 'AAAAAA' })] }));
children.push(sectionHeading('To Be Completed by Attorney'));
children.push(fieldTable([
  { label: 'Caption for File', field: 'caption_for_file' },
  { label: 'Fee or Retainer Agreement', field: 'fee_retainer_agreement' },
  { label: 'Follow-up Date', field: 'follow_up_date' },
  { label: 'Attorney Notes', field: 'attorney_notes' },
]));

const doc = new Document({
  sections: [{
    properties: {
      page: {
        size: { width: PAGE_WIDTH, height: 15840 },
        margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN }
      }
    },
    children
  }]
});

Packer.toBuffer(doc).then(buf => {
  const outPath = path.join(__dirname, '..', 'templates', 'estate_planning_template.docx');
  fs.writeFileSync(outPath, buf);
  console.log('Wrote', outPath);
});
