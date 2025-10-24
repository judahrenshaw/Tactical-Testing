
interface InvitationEmailData {
    name: string;
    role: string;
    signInLink: string;
}

export function getInvitationEmailHtml(data: InvitationEmailData): string {
    const { name, role, signInLink } = data;
    return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>You're Invited!</title>
    <style>
        body {
            margin: 0;
            padding: 0;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol';
            background-color: #f4f4f7;
            color: #333;
        }
        .container {
            max-width: 600px;
            margin: 40px auto;
            background-color: #ffffff;
            border: 1px solid #e0e0e0;
            border-radius: 8px;
            overflow: hidden;
        }
        .header {
            background-color: #0d1a2e;
            color: #ffffff;
            padding: 30px;
            text-align: center;
        }
        .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 600;
        }
        .content {
            padding: 40px 30px;
            line-height: 1.6;
            text-align: left;
        }
        .content p {
            margin: 0 0 20px;
        }
        .button-container {
            text-align: center;
            margin-top: 30px;
        }
        .button {
            display: inline-block;
            background-color: #f9532d;
            color: #ffffff !important;
            padding: 12px 25px;
            border-radius: 5px;
            text-decoration: none;
            font-weight: 600;
        }
        .footer {
            background-color: #f4f4f7;
            text-align: center;
            padding: 20px;
            font-size: 12px;
            color: #888;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>You're Invited to Join Tactical Testing</h1>
        </div>
        <div class="content">
            <p>Hello ${name},</p>
            <p>You have been invited to create an account on the Tactical Testing platform with the role of <strong>${role}</strong>. Please click the button below to complete your registration and set up your account.</p>
            <div class="button-container">
                <a href="${signInLink}" class="button" style="color: #ffffff;">Create Your Account</a>
            </div>
            <p style="margin-top: 30px;">If you have any trouble with the button above, you can copy and paste the following URL into your browser:</p>
            <p style="font-size: 12px; color: #888; word-break: break-all;">${signInLink}</p>
        </div>
        <div class="footer">
            <p>&copy; 2024 Tactical Testing. All rights reserved.</p>
        </div>
    </div>
</body>
</html>
`;
}
