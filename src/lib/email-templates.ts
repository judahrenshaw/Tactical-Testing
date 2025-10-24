import { Invitation } from '@/app/lib/types';

interface InvitationEmailData extends Invitation {
  signInLink: string;
}

export function getInvitationEmailHtml(data: InvitationEmailData): string {
  const { name, role, signInLink } = data;

  // Simple, robust inline-styled HTML for email clients
  return `
    <!DOCTYPE html>
    <html>
    <head>
        <meta charset="UTF-g">
        <title>You're Invited!</title>
    </head>
    <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 10px;">
            <h1 style="color: #0d2c4f;">You're Invited to Join Tactical Testing!</h1>
            <p>Hello ${name},</p>
            <p>You have been invited to join the Tactical Testing platform with the role of <strong>${role}</strong>.</p>
            <p>Please click the button below to create your account and get started.</p>
            <p style="text-align: center; margin: 30px 0;">
                <a href="${signInLink}" style="background-color: #1a73e8; color: #ffffff; padding: 15px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">
                    Accept Invitation
                </a>
            </p>
            <p>If you're having trouble with the button, you can also copy and paste the following link into your browser:</p>
            <p style="word-break: break-all;">${signInLink}</p>
            <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;" />
            <p style="font-size: 0.9em; color: #777;">If you did not expect this invitation, you can safely ignore this email.</p>
        </div>
    </body>
    </html>
  `;
}
