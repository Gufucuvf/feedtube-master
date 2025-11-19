import * as brevo from '@getbrevo/brevo';
import VerificationEmail from "../../emails/VerificationEmail";
import { ApiResponse } from "@/types/ApiResponse";
import { render } from '@react-email/render';

export async function sendVerificationEmail(
    email: string,
    username: string,
    verifyCode: string,
): Promise<ApiResponse> {
    try {
        // Check if API key exists
        if (!process.env.BREVO_API_KEY) {
            console.error("BREVO_API_KEY is not defined in environment variables");
            return {
                success: false,
                message: "Email service configuration error"
            };
        }

        const apiInstance = new brevo.TransactionalEmailsApi();
        
        // Set API key correctly
        apiInstance.setApiKey(
            brevo.TransactionalEmailsApiApiKeys.apiKey, 
            process.env.BREVO_API_KEY
        );

        // Render the email template (render is synchronous, not async)
        const htmlContent = render(VerificationEmail({ username, otp: verifyCode }));

        const sendSmtpEmail = new brevo.SendSmtpEmail();
        
        sendSmtpEmail.sender = { 
            name: "FeedTube Team", 
            email: "amansingh.delhi2005@gmail.com" 
        };
        sendSmtpEmail.to = [{ email, name: username }];
        sendSmtpEmail.subject = "Verification Code for FeedTube";
        sendSmtpEmail.htmlContent = htmlContent;
        sendSmtpEmail.replyTo = { 
            email: "amansingh.delhi2005@gmail.com", 
            name: "FeedTube Team" 
        };

        // Send the email
        const response = await apiInstance.sendTransacEmail(sendSmtpEmail);
        
        console.log("Email sent successfully:", response);

        return {
            success: true,
            message: "Verification email sent successfully"
        };

    } catch (error: any) {
        console.error("Error sending verification email:", error);
        
        // Handle specific Brevo errors
        if (error.response) {
            console.error("Brevo API Error:", error.response.body);
            
            // Check for specific error messages
            const errorMessage = error.response.body?.message || error.message;
            
            if (errorMessage.includes("sender") || errorMessage.includes("not authorized")) {
                return {
                    success: false,
                    message: "Sender email is not verified in Brevo. Please verify 'amansingh.delhi2005@gmail.com' in Brevo's Senders settings."
                };
            }
            
            if (errorMessage.includes("Invalid key")) {
                return {
                    success: false,
                    message: "Invalid Brevo API key"
                };
            }
        }
        
        return {
            success: false,
            message: `Failed to send verification email: ${error.message || 'Unknown error'}`
        };
    }
}