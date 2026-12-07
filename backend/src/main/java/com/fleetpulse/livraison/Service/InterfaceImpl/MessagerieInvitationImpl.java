package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Config.SecretLocal;
import com.fleetpulse.livraison.Service.Interface.MessagerieInvitation;
import com.fleetpulse.livraison.Service.Interface.NotificationSender;
import com.fleetpulse.livraison.Service.MarketplaceException;
import jakarta.annotation.PostConstruct;
import jakarta.mail.internet.MimeMessage;
import java.util.List;
import java.util.Properties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

/**
 * Envoi des invitations par la boite mail du responsable (SMTP, Gmail par defaut).
 *
 * <p>.secrets/gmail.txt : 1re ligne l'adresse, 2e ligne le mot de passe d'application. Sans ce fichier, l'envoi est
 * simule (journal du serveur). Mode demonstration, actif par defaut : tout part a l'adresse du responsable, jamais
 * au commerce. INVITATION_DEMO=false pour ecrire vraiment aux commerces.
 */
@Component
public class MessagerieInvitationImpl implements MessagerieInvitation {
    private static final Logger log = LoggerFactory.getLogger(MessagerieInvitationImpl.class);

    private record Boite(String adresse, String motDePasse) { }

    @Value("${app.invitation.smtp-hote:smtp.gmail.com}") private String hote;
    @Value("${app.invitation.smtp-port:587}") private int port;
    @Value("${app.invitation.smtp-tls:true}") private boolean tls;
    @Value("${app.invitation.smtp-fichier:}") private String fichier;
    @Value("${app.invitation.demo:true}") private boolean demo;
    @Value("${app.invitation.adresse-demo:}") private String adresseDemo;
    @Autowired private NotificationSender journal;

    @PostConstruct
    void initialiser() { adresseDemo = adresseDemo == null ? "" : adresseDemo.strip(); }

    private Boite boite() {
        List<String> l = SecretLocal.lignes(fichier);
        // Google affiche le mot de passe d'application en 4 groupes : les espaces n'en font pas partie
        return l.size() < 2 || !l.get(0).contains("@") ? null : new Boite(l.get(0), l.get(1).replaceAll("\\s", ""));
    }

    @Override
    public Mode mode() { return boite() == null ? Mode.SIMULE : demo ? Mode.DEMO : Mode.REEL; }

    /** Adresse qui recoit les emails en mode demonstration, masquee pour l'ecran ; null dans les autres modes. */
    @Override
    public String adresseDemoMasquee() {
        Boite b = boite();
        if (b == null || !demo) return null;
        String a = versDemo(b);
        int at = a.indexOf('@');
        return a.substring(0, Math.min(2, at)) + "•••" + a.substring(at);
    }

    private String versDemo(Boite b) { return adresseDemo.contains("@") ? adresseDemo : b.adresse(); }

    /** Envoie et renvoie le mode reellement applique ; en cas d'echec, exception : l'appelant n'enregistre rien. */
    @Override
    public Mode envoyer(String commerce, String destinataire, String sujet, String message) {
        Boite b = boite();
        if (b == null) {
            journal.envoyerEmail(destinataire == null ? commerce : destinataire, sujet, message);
            return Mode.SIMULE;
        }
        if (!demo && destinataire == null) throw new IllegalArgumentException("Indiquez l'adresse email du commerce.");
        JavaMailSenderImpl smtp = new JavaMailSenderImpl();
        smtp.setHost(hote);
        smtp.setPort(port);
        smtp.setUsername(b.adresse());
        smtp.setPassword(b.motDePasse());
        smtp.setDefaultEncoding("UTF-8");
        Properties p = smtp.getJavaMailProperties();
        p.put("mail.smtp.auth", String.valueOf(tls));
        p.put("mail.smtp.starttls.enable", String.valueOf(tls));
        p.put("mail.smtp.starttls.required", String.valueOf(tls));
        for (String d : List.of("connectiontimeout", "timeout", "writetimeout")) p.put("mail.smtp." + d, "10000");
        try {
            MimeMessage m = smtp.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(m, "UTF-8");
            h.setFrom(b.adresse(), "FleetPulse");
            h.setTo(demo ? versDemo(b) : destinataire);
            h.setSubject(demo ? "[Démo] " + sujet : sujet);
            h.setText(demo ? message + "\n\n--\nMode démonstration : invitation préparée pour « " + commerce
                    + " ». Elle n'a pas été envoyée au commerce." : message);
            smtp.send(m);
            return demo ? Mode.DEMO : Mode.REEL;
        } catch (org.springframework.mail.MailAuthenticationException e) {
            log.warn("Invitation : boite mail refusee par {}", hote);
            throw new MarketplaceException(503, "ENVOI_IMPOSSIBLE", "La boîte mail refuse la connexion : vérifiez l'adresse et le mot de passe d'application.");
        } catch (Exception e) {
            log.warn("Invitation : envoi impossible ({})", e.getClass().getSimpleName());
            throw new MarketplaceException(503, "ENVOI_IMPOSSIBLE", "L'email n'est pas parti. Vérifiez la connexion Internet puis réessayez.");
        }
    }
}
