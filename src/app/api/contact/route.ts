import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { PRIVACY_POLICY_URL } from '@/data/privacy';

export const dynamic = 'force-dynamic';

const SUBMISSIONS_FILE = path.join(process.cwd(), 'src', 'data', 'storedContactSubmissions.json');
const RECIPIENTS = ['communications@lambda-cro.com', 'lambdaresearch.digital@gmail.com'];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, projectType, scale, message, privacyConsent, marketingConsent } = body;

    if (!name || !email || !message) {
      return NextResponse.json(
        { success: false, error: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }
    // The form requires the visitor to accept the Privacy Policy (as on the main Lambda website)
    if (privacyConsent !== true) {
      return NextResponse.json(
        { success: false, error: 'Please accept the Privacy Policy to send your inquiry.' },
        { status: 400 }
      );
    }

    const newSubmission = {
      id: 'sub_' + Date.now(),
      submittedAt: new Date().toISOString(),
      recipients: RECIPIENTS,
      name,
      email,
      serviceRequested: projectType || 'Not specified',
      projectScale: scale || 'Not specified',
      message,
      // Record of consent given with the inquiry
      consent: {
        privacyPolicyAccepted: true,
        emailCommunications: marketingConsent === true,
        privacyPolicyUrl: PRIVACY_POLICY_URL,
        givenAt: new Date().toISOString(),
      },
    };

    // Read existing submissions or initialize
    let submissions: unknown[] = [];
    try {
      if (fs.existsSync(SUBMISSIONS_FILE)) {
        const fileContent = fs.readFileSync(SUBMISSIONS_FILE, 'utf-8');
        submissions = JSON.parse(fileContent);
      }
    } catch {
      submissions = [];
    }

    submissions.unshift(newSubmission);

    // Save to persistent file
    try {
      const dataDir = path.dirname(SUBMISSIONS_FILE);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      fs.writeFileSync(SUBMISSIONS_FILE, JSON.stringify(submissions, null, 2), 'utf-8');
    } catch (saveErr) {
      console.warn('Could not persist submission to file:', saveErr);
    }

    console.log(`[Contact Form Submission] ${newSubmission.id} queued for: ${RECIPIENTS.join(', ')}`);

    return NextResponse.json({
      success: true,
      message: 'Inquiry received and queued for dispatch.',
      recipients: RECIPIENTS,
      submissionId: newSubmission.id,
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Failed to process inquiry' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    let submissions: unknown[] = [];
    if (fs.existsSync(SUBMISSIONS_FILE)) {
      const fileContent = fs.readFileSync(SUBMISSIONS_FILE, 'utf-8');
      submissions = JSON.parse(fileContent);
    }
    return NextResponse.json({ success: true, count: submissions.length, recipients: RECIPIENTS });
  } catch (err) {
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
