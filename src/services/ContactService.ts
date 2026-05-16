import { ContactFormData } from '../types';

const TO_EMAIL = 'gianluca.sovilla@gmail.com';

export const ContactService = {
  isConfigured(): boolean {
    return false; // mailto: fallback — no backend required
  },

  async send(data: ContactFormData): Promise<{ success: boolean; error?: string }> {
    const subject = encodeURIComponent(data.oggetto || 'Messaggio da Hedge AI');
    const body = encodeURIComponent(
      `Da: ${data.nome || 'N/D'}\nEmail: ${data.email}\n\n${data.messaggio}`
    );
    window.location.href = `mailto:${TO_EMAIL}?subject=${subject}&body=${body}`;
    return { success: true };
  },
};
