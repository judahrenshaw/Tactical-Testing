
interface InvitationEmailProps {
    name: string;
    role: string;
    signInLink: string;
}

export function getInvitationEmailHtml({ name, role, signInLink }: InvitationEmailProps): string {
    const emailBody = `
        <div style="font-family: Arial, sans-serif; line-height: 1.6;">
            <h2>Hello ${name},</h2>
            <p>You have been invited to join <strong>Tactical Testing</strong> as a <strong>${role}</strong>.</p>
            <p>Please click the button below to create your account and get started:</p>
            <a href="${signInLink}" style="background-color: #2E4A62; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
                Accept Invitation
            </a>
            <p>If you did not expect this invitation, you can safely ignore this email.</p>
            <br>
            <p>Best regards,</p>
            <p>The Tactical Testing Team</p>
        </div>
    `;
    return emailBody;
}
