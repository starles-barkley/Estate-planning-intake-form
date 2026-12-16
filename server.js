// server.js — Estate Planning Intake App
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import bodyParser from 'body-parser';
import fs from 'fs';
import PizZip from 'pizzip';
import Docxtemplater from 'docxtemplater';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import dotenv from 'dotenv';
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(bodyParser.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// One child's optional fields
const childSchema = z.object({
  name: z.string().optional(),
  dob: z.string().optional(),
  pob: z.string().optional(),
  age: z.string().optional(),
  ssn: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  occupation: z.string().optional(),
  spouse_name: z.string().optional(),
  children_names_ages: z.string().optional(),
  special_needs: z.string().optional(),
  adopted_divorced_separated: z.string().optional(),
}).optional();

// Validation schema
const IntakeData = z.object({
  // Clients
  client_name: z.string().min(1, "Client name is required"),
  client_occupation: z.string().optional(),
  client_dob: z.string().optional(),
  client_pob: z.string().optional(),
  client_home_address: z.string().optional(),
  client_telephone: z.string().min(1, "Client telephone is required"),
  client_bus_telephone: z.string().optional(),
  client_ssn: z.string().optional(),

  spouse_name: z.string().optional(),
  spouse_occupation: z.string().optional(),
  spouse_dob: z.string().optional(),
  spouse_pob: z.string().optional(),
  spouse_home_address: z.string().optional(),
  spouse_telephone: z.string().optional(),
  spouse_bus_telephone: z.string().optional(),
  spouse_ssn: z.string().optional(),

  marriage_date_place: z.string().optional(),
  residence_length_state: z.string().optional(),
  prior_residences: z.string().optional(),
  prior_marriages: z.string().optional(),

  // Children (up to 4)
  child1: childSchema,
  child2: childSchema,
  child3: childSchema,
  child4: childSchema,

  // Wills / POA
  gifts_description: z.string().optional(),
  existing_will: z.boolean().optional(),
  existing_poa: z.boolean().optional(),

  // Real property
  client_residence_value: z.string().optional(),
  spouse_residence_value: z.string().optional(),
  client_recreational_value: z.string().optional(),
  spouse_recreational_value: z.string().optional(),
  client_investment_value: z.string().optional(),
  spouse_investment_value: z.string().optional(),
  total_real_property_value: z.string().optional(),

  stocks_bonds_details: z.string().optional(),
  closely_held_stock_details: z.string().optional(),

  client_checking_bank: z.string().optional(),
  client_checking_balance: z.string().optional(),
  spouse_checking_bank: z.string().optional(),
  spouse_checking_balance: z.string().optional(),
  client_savings_bank: z.string().optional(),
  client_savings_balance: z.string().optional(),
  spouse_savings_bank: z.string().optional(),
  spouse_savings_balance: z.string().optional(),
  client_cd_bank: z.string().optional(),
  client_cd_amount: z.string().optional(),
  spouse_cd_bank: z.string().optional(),
  spouse_cd_amount: z.string().optional(),

  client_ins_company: z.string().optional(),
  client_ins_face_amount: z.string().optional(),
  client_ins_loans: z.string().optional(),
  client_ins_type: z.string().optional(),
  client_ins_owner: z.string().optional(),
  client_ins_beneficiary1: z.string().optional(),
  client_ins_beneficiary2: z.string().optional(),
  spouse_ins_company: z.string().optional(),
  spouse_ins_face_amount: z.string().optional(),
  spouse_ins_loans: z.string().optional(),
  spouse_ins_type: z.string().optional(),
  spouse_ins_owner: z.string().optional(),
  spouse_ins_beneficiary1: z.string().optional(),
  spouse_ins_beneficiary2: z.string().optional(),

  jewelry: z.string().optional(),
  antiques: z.string().optional(),
  art_objects: z.string().optional(),
  automobiles: z.string().optional(),
  boats: z.string().optional(),
  collections: z.string().optional(),

  client_benefit_plans: z.string().optional(),
  spouse_benefit_plans: z.string().optional(),

  physician_name: z.string().optional(),
  physician_contact: z.string().optional(),
  dentist_name: z.string().optional(),
  dentist_contact: z.string().optional(),
  clergy_name: z.string().optional(),
  clergy_contact: z.string().optional(),

  intake_date: z.string().optional()
}).refine((data) => {
  if (data.spouse_name && data.spouse_name.trim()) {
    return data.spouse_telephone && data.spouse_telephone.trim();
  }
  return true;
}, {
  message: "Spouse telephone is required when spouse name is provided",
  path: ["spouse_telephone"]
});

// Email configuration
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Helper functions
const safe = (v) => (v == null || v === '') ? '' : String(v);
const formatPhone = (phone) => {
  if (!phone) return '';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
  }
  return phone;
};

function mapChild(c) {
  c = c || {};
  return {
    name: safe(c.name),
    dob: safe(c.dob),
    pob: safe(c.pob),
    age: safe(c.age),
    ssn: safe(c.ssn),
    address: safe(c.address),
    phone: formatPhone(c.phone),
    occupation: safe(c.occupation),
    spouse_name: safe(c.spouse_name),
    children_names_ages: safe(c.children_names_ages),
    special_needs: safe(c.special_needs),
    adopted_divorced_separated: safe(c.adopted_divorced_separated),
  };
}

// Map form data to template fields
function mapIntakeFields(data) {
  const mapped = {
    intake_date: safe(data.intake_date),

    client_name: safe(data.client_name),
    client_occupation: safe(data.client_occupation),
    client_dob: safe(data.client_dob),
    client_pob: safe(data.client_pob),
    client_home_address: safe(data.client_home_address),
    client_telephone: formatPhone(data.client_telephone),
    client_bus_telephone: formatPhone(data.client_bus_telephone),
    client_ssn: safe(data.client_ssn),

    spouse_name: safe(data.spouse_name),
    spouse_occupation: safe(data.spouse_occupation),
    spouse_dob: safe(data.spouse_dob),
    spouse_pob: safe(data.spouse_pob),
    spouse_home_address: safe(data.spouse_home_address),
    spouse_telephone: formatPhone(data.spouse_telephone),
    spouse_bus_telephone: formatPhone(data.spouse_bus_telephone),
    spouse_ssn: safe(data.spouse_ssn),

    marriage_date_place: safe(data.marriage_date_place),
    residence_length_state: safe(data.residence_length_state),
    prior_residences: safe(data.prior_residences),
    prior_marriages: safe(data.prior_marriages),

    gifts_description: safe(data.gifts_description),
    existing_will_yn: data.existing_will ? '[X]' : '[ ]',
    existing_poa_yn: data.existing_poa ? '[X]' : '[ ]',

    client_residence_value: safe(data.client_residence_value),
    spouse_residence_value: safe(data.spouse_residence_value),
    client_recreational_value: safe(data.client_recreational_value),
    spouse_recreational_value: safe(data.spouse_recreational_value),
    client_investment_value: safe(data.client_investment_value),
    spouse_investment_value: safe(data.spouse_investment_value),
    total_real_property_value: safe(data.total_real_property_value),

    stocks_bonds_details: safe(data.stocks_bonds_details),
    closely_held_stock_details: safe(data.closely_held_stock_details),

    client_checking_bank: safe(data.client_checking_bank),
    client_checking_balance: safe(data.client_checking_balance),
    spouse_checking_bank: safe(data.spouse_checking_bank),
    spouse_checking_balance: safe(data.spouse_checking_balance),
    client_savings_bank: safe(data.client_savings_bank),
    client_savings_balance: safe(data.client_savings_balance),
    spouse_savings_bank: safe(data.spouse_savings_bank),
    spouse_savings_balance: safe(data.spouse_savings_balance),
    client_cd_bank: safe(data.client_cd_bank),
    client_cd_amount: safe(data.client_cd_amount),
    spouse_cd_bank: safe(data.spouse_cd_bank),
    spouse_cd_amount: safe(data.spouse_cd_amount),

    client_ins_company: safe(data.client_ins_company),
    client_ins_face_amount: safe(data.client_ins_face_amount),
    client_ins_loans: safe(data.client_ins_loans),
    client_ins_type: safe(data.client_ins_type),
    client_ins_owner: safe(data.client_ins_owner),
    client_ins_beneficiary1: safe(data.client_ins_beneficiary1),
    client_ins_beneficiary2: safe(data.client_ins_beneficiary2),
    spouse_ins_company: safe(data.spouse_ins_company),
    spouse_ins_face_amount: safe(data.spouse_ins_face_amount),
    spouse_ins_loans: safe(data.spouse_ins_loans),
    spouse_ins_type: safe(data.spouse_ins_type),
    spouse_ins_owner: safe(data.spouse_ins_owner),
    spouse_ins_beneficiary1: safe(data.spouse_ins_beneficiary1),
    spouse_ins_beneficiary2: safe(data.spouse_ins_beneficiary2),

    jewelry: safe(data.jewelry),
    antiques: safe(data.antiques),
    art_objects: safe(data.art_objects),
    automobiles: safe(data.automobiles),
    boats: safe(data.boats),
    collections: safe(data.collections),

    client_benefit_plans: safe(data.client_benefit_plans),
    spouse_benefit_plans: safe(data.spouse_benefit_plans),

    physician_name: safe(data.physician_name),
    physician_contact: safe(data.physician_contact),
    dentist_name: safe(data.dentist_name),
    dentist_contact: safe(data.dentist_contact),
    clergy_name: safe(data.clergy_name),
    clergy_contact: safe(data.clergy_contact),

    // Attorney section (blank for manual completion)
    caption_for_file: '',
    fee_retainer_agreement: '',
    follow_up_date: '',
    attorney_notes: ''
  };

  for (let n = 1; n <= 4; n++) {
    const c = mapChild(data[`child${n}`]);
    for (const [k, v] of Object.entries(c)) {
      mapped[`child${n}_${k}`] = v;
    }
  }

  return mapped;
}

// Generate Word document
function generateIntakeDocument(data) {
  const templatePath = path.join(__dirname, 'templates', 'estate_planning_template.docx');

  if (!fs.existsSync(templatePath)) {
    throw new Error('Template file not found. Please ensure estate_planning_template.docx exists in the templates folder.');
  }

  const content = fs.readFileSync(templatePath, 'binary');
  const zip = new PizZip(content);

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
    delimiters: { start: '[[', end: ']]' },
  });

  const mappedData = mapIntakeFields(data);

  console.log('Generating estate planning document for:', mappedData.client_name);

  try {
    doc.render(mappedData);
  } catch (error) {
    console.error('Template rendering error:', error);
    throw new Error('Failed to generate document: ' + error.message);
  }

  return doc.getZip().generate({ type: 'nodebuffer' });
}

// Send email with attachment
async function sendIntakeEmail(data, documentBuffer) {
  const clientName = data.client_name || 'Unknown Client';
  const filename = `Estate_Planning_${clientName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.docx`;

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: process.env.EMAIL_TO || 'intake@cslawok.com',
    subject: `New Estate Planning Intake - ${clientName}`,
    html: `
      <h2>New Estate Planning Data Sheet Submission</h2>
      <p><strong>Client:</strong> ${clientName}</p>
      <p><strong>Phone:</strong> ${formatPhone(data.client_telephone)}</p>
      <p><strong>Spouse:</strong> ${data.spouse_name || 'N/A'}</p>
      <p><strong>Submitted:</strong> ${data.intake_date}</p>
      <br>
      <p>Please see attached completed estate planning data sheet.</p>
    `,
    attachments: [
      {
        filename: filename,
        content: documentBuffer,
        contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      }
    ]
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', info.messageId);
    return info;
  } catch (error) {
    console.error('Email sending error:', error);
    throw new Error('Failed to send email: ' + error.message);
  }
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/success', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Intake Submitted - Coffman & Seidenberger, PLLC</title>
      <style>
        body { font-family: system-ui, sans-serif; background: #f7f7f8; margin: 0; padding: 2rem; }
        .container { max-width: 600px; margin: 0 auto; background: white; padding: 2rem; border-radius: 16px; box-shadow: 0 8px 30px rgba(0,0,0,.06); text-align: center; }
        .logo { margin-bottom: 1.5rem; }
        .logo img { max-height: 60px; height: auto; }
        h1 { color: #2c5282; margin-bottom: 1rem; }
        p { color: #4a5568; line-height: 1.6; margin-bottom: 1rem; }
        .success-icon { font-size: 3rem; color: #38a169; margin-bottom: 1rem; }
        .contact-info { background: #f7fafc; padding: 1rem; border-radius: 8px; margin-top: 1.5rem; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">
          <img src="coffman-seidenberger-logo.png" alt="Coffman & Seidenberger, PLLC">
        </div>
        <div class="success-icon">✓</div>
        <h1>Estate Planning Data Sheet Submitted Successfully</h1>
        <p>Thank you for submitting your estate planning information. We have received it and will be in contact with you regarding next steps.</p>
        <div class="contact-info">
          <p><strong>Questions?</strong> Contact us at:<br>
          Email: office@cslawok.com<br>
          Phone: (918) 921-1003</p>
        </div>
      </div>
    </body>
    </html>
  `);
});

app.post('/submit-intake', async (req, res) => {
  try {
    const validatedData = IntakeData.parse(req.body);

    const documentBuffer = generateIntakeDocument(validatedData);

    await sendIntakeEmail(validatedData, documentBuffer);

    console.log('Estate planning intake submission successful for:', validatedData.client_name);
    res.json({ success: true, message: 'Estate planning data sheet submitted successfully' });

  } catch (error) {
    console.error('Intake submission error:', error);

    if (error instanceof z.ZodError) {
      return res.status(400).json({
        error: 'Validation error',
        details: error.errors
      });
    }

    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', service: 'Estate Planning Intake App' });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log(`Estate Planning Intake server running on http://localhost:${PORT}`);
  console.log('Environment check:');
  console.log('- EMAIL_HOST:', process.env.EMAIL_HOST || 'Not set (using smtp.gmail.com)');
  console.log('- EMAIL_USER:', process.env.EMAIL_USER ? 'Set' : 'Not set');
  console.log('- EMAIL_TO:', process.env.EMAIL_TO || 'Not set (using intake@cslawok.com)');
});
