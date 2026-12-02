package com.fleetpulse.livraison.Security;

import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Limite les tentatives de connexion (securite, docs/SECURITE.md) : au plus N echecs par identifiant et M par adresse IP
 * sur une fenetre glissante. Au-dela, la connexion est refusee (429) jusqu'a ce que le plus ancien echec sorte de la fenetre.
 * Une connexion reussie remet le compteur de l'identifiant a zero.
 *
 * <p>Les compteurs sont gardes par {@link CompteursEchecs} : Redis quand il est configure (partage entre instances,
 * survit a un redemarrage du backend), sinon la memoire du processus. Voir docs/REDIS.md.
 */
@Component
public class LimiteurConnexion {
    private final int maxEchecs;
    private final int maxEchecsIp;
    private final Duration fenetre;
    private final CompteursEchecs compteurs;

    @Autowired
    public LimiteurConnexion(@Value("${app.securite.connexion.max-echecs:5}") int maxEchecs,
                             @Value("${app.securite.connexion.max-echecs-ip:30}") int maxEchecsIp,
                             @Value("${app.securite.connexion.fenetre-minutes:15}") long fenetreMinutes,
                             CompteursEchecs compteurs) {
        this.maxEchecs = Math.max(1, maxEchecs);
        this.maxEchecsIp = Math.max(1, maxEchecsIp);
        this.fenetre = Duration.ofMinutes(Math.max(1, fenetreMinutes));
        this.compteurs = compteurs;
    }

    /** Leve 429 si l'identifiant ou l'adresse a atteint sa limite. */
    public void verifier(String identifiant, String ip) {
        long attente = Math.max(compteurs.attenteSecondes(cleIdentifiant(identifiant), maxEchecs, fenetre),
                ip == null ? 0 : compteurs.attenteSecondes(cleIp(ip), maxEchecsIp, fenetre));
        if (attente > 0) {
            long minutes = Math.max(1, (attente + 59) / 60);
            throw new MarketplaceException(429, "TROP_DE_TENTATIVES",
                    "Trop de tentatives de connexion. Réessayez dans " + minutes + " minute" + (minutes > 1 ? "s" : "") + ".");
        }
    }

    public void echec(String identifiant, String ip) {
        compteurs.ajouter(cleIdentifiant(identifiant), fenetre);
        if (ip != null) compteurs.ajouter(cleIp(ip), fenetre);
    }

    public void succes(String identifiant) {
        compteurs.effacer(cleIdentifiant(identifiant));
    }

    static String cleIdentifiant(String identifiant) {
        return "connexion:id:" + (identifiant == null ? "" : identifiant.trim().toLowerCase(Locale.ROOT));
    }

    static String cleIp(String ip) {
        return "connexion:ip:" + ip;
    }

    /** Stockage des echecs horodates. Implementations : {@link EnMemoire} (defaut) et RedisCompteursEchecs. */
    public interface CompteursEchecs {
        void ajouter(String cle, Duration fenetre);

        /** Secondes avant de pouvoir reessayer, 0 si la limite n'est pas atteinte. */
        long attenteSecondes(String cle, int limite, Duration fenetre);

        void effacer(String cle);
    }

    /** Compteurs dans la memoire du processus : perdus au redemarrage, propres a une instance. */
    public static class EnMemoire implements CompteursEchecs {
        private final Map<String, Deque<Instant>> echecs = new ConcurrentHashMap<>();
        private final Clock horloge;

        public EnMemoire() { this(Clock.systemUTC()); }

        public EnMemoire(Clock horloge) { this.horloge = horloge; }

        @Override
        public void ajouter(String cle, Duration fenetre) {
            Instant maintenant = horloge.instant();
            echecs.compute(cle, (k, file) -> {
                Deque<Instant> f = file == null ? new ArrayDeque<>() : file;
                purger(f, maintenant, fenetre);
                f.addLast(maintenant);
                return f;
            });
        }

        @Override
        public long attenteSecondes(String cle, int limite, Duration fenetre) {
            Deque<Instant> f = echecs.get(cle);
            if (f == null) return 0;
            synchronized (f) {
                Instant maintenant = horloge.instant();
                purger(f, maintenant, fenetre);
                if (f.size() < limite) return 0;
                return Math.max(1, Duration.between(maintenant, f.peekFirst().plus(fenetre)).toSeconds());
            }
        }

        @Override
        public void effacer(String cle) { echecs.remove(cle); }

        private static void purger(Deque<Instant> f, Instant maintenant, Duration fenetre) {
            synchronized (f) {
                while (!f.isEmpty() && !f.peekFirst().plus(fenetre).isAfter(maintenant)) f.removeFirst();
            }
        }
    }
}
