import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport, Transporter } from "nodemailer";

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

@Injectable()
export class MailService {
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>("SMTP_HOST");
    const port = Number(config.get<string>("SMTP_PORT") ?? 587);
    const user = config.get<string>("SMTP_USER");
    const password = config.get<string>("SMTP_PASSWORD");
    this.from = config.get<string>("SMTP_FROM") ?? "";
    this.transporter =
      host && this.from
        ? createTransport({
            host,
            port,
            secure:
              config.get<string>("SMTP_SECURE") === "true" || port === 465,
            auth: user && password ? { user, pass: password } : undefined,
          })
        : null;
  }

  isConfigured() {
    return Boolean(this.transporter && this.from);
  }

  async sendPasswordReset(email: string, firstName: string, resetUrl: string) {
    if (!this.transporter) throw new Error("SMTP is not configured");
    await this.transporter.sendMail({
      from: this.from,
      to: email,
      subject: "Reinitialisation du mot de passe - CarRental",
      text: `Bonjour ${firstName},\n\nPour definir un nouveau mot de passe, ouvrez ce lien (valable 15 minutes) :\n${resetUrl}\n\nSi vous n'avez pas demande cette reinitialisation, ignorez ce message.`,
      html: `<p>Bonjour,</p><p>Pour definir un nouveau mot de passe, cliquez sur le lien suivant. Il expire dans 15 minutes.</p><p><a href="${resetUrl}">Reinitialiser mon mot de passe</a></p><p>Si vous n'avez pas demande cette reinitialisation, ignorez ce message.</p>`,
    });
  }

  async sendTemporaryPassword(
    email: string,
    firstName: string,
    password: string,
  ) {
    if (!this.transporter) throw new Error("SMTP is not configured");
    const result = await this.transporter.sendMail({
      from: this.from,
      to: email,
      subject: "Votre accès CarRental",
      text: `Bonjour ${firstName},\n\nVotre compte CarRental a ete cree. Votre mot de passe temporaire est : 
      ${password}\n\nConnectez-vous avec cette adresse e-mail et changez ce mot de passe avant d'acceder a l'application.
      \n\nSi vous n'attendiez pas ce message, contactez votre administrateur.`,
      html: `<p>Bonjour ${escapeHtml(firstName)},</p><p>Votre compte CarRental a ete cree. Voici votre mot de passe temporaire
       :</p><p><strong>${escapeHtml(password)}</strong></p><p>Connectez-vous avec cette adresse e-mail et changez ce mot de passe avant d'acceder a l'application.</p><p>Si vous n'attendiez pas ce message, contactez votre administrateur.</p>`,
    });
    const accepted = (result.accepted ?? []).some(
      (recipient) => recipient.toLowerCase() === email.toLowerCase(),
    );
    if (!accepted) throw new Error("The recipient email address was rejected.");
  }
}
