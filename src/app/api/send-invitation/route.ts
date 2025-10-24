import { type NextRequest, NextResponse } from 'next/server';
import sgMail from '@sendgrid/mail';
import { Invitation } from '@/app/lib/types';

// Ensure the SendGrid API key is set in your environment variables
if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

export async function POST(req: NextRequest) {
  if (!process.env.SENDGRID_API_KEY) {
    console.error('SENDGRID_API_KEY is not set.');
    return NextResponse.json({ error: 'Email service is not configured.' }, { status: 500 });
  }

  try {
    const invitation = await req.json() as Invitation;
    const { email, name, role } = invitation;

    if (!email || !name || !role) {
      return NextResponse.json({ error: 'Missing required fields: email, name, or role.' }, { status: 400 });
    }

    const signInLink = new URL(req.url).origin;

    const msg = {
      to: email,
      from: 'info@tacticaltutoring.com', // This must be a verified sender in your SendGrid account
      subject: `You're invited to join Tactical Testing!`,
      html: `
        <p>Hello ${name},</p>
        <p>You have been invited to join Tactical Testing as a ${role}.</p>
        <p>Please <a href="${signInLink}">click here to sign up</a> and get started.</p>
        <p>Thanks,</p>
        <p>The Tactical Testing Team</p>
      `,
    };

    await sgMail.send(msg);

    return NextResponse.json({ message: 'Invitation email sent successfully.' }, { status: 200 });
  } catch (error) {
    console.error('Error sending email:', error);
    return NextResponse.json({ error: 'Failed to send email.' }, { status: 500 });
  }
}
