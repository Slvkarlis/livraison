package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.RemiseDto.*;
import com.fleetpulse.livraison.Model.Livraison;
import com.fleetpulse.livraison.Repository.LivraisonRepository;
import com.fleetpulse.livraison.Service.Interface.CodeRemiseService;
import com.fleetpulse.livraison.Service.Interface.RemiseClientService;
import com.fleetpulse.livraison.Service.Interface.SecretRemise;
import com.fleetpulse.livraison.Service.JetonRemise;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cote client de la remise : QR dynamique (US-305) et renvoi du code de secours (US-310), seulement colis en route. */
@Service @Transactional
public class RemiseClientServiceImpl implements RemiseClientService {
    @Autowired private LivraisonRepository commandes;
    @Autowired private CodeRemiseService codesRemise;
    @Autowired private SecretRemise secret;

    /** Chaque appel remplace le QR precedent (nouveau nonce) : seul le QR affiche en dernier est valable. */
    @Override
    public QrRemiseVue qr(String email, Long id) {
        Livraison c = enRoute(email, id);
        Instant expireLe = Instant.now().plusSeconds(JetonRemise.DUREE_SECONDES).truncatedTo(java.time.temporal.ChronoUnit.SECONDS);
        c.setRemiseNonce(JetonRemise.nouveauNonce());
        c.setRemiseQrExpireLe(expireLe);
        return new QrRemiseVue(JetonRemise.contenu(c.getCodeSuivi(), c.getRemiseNonce(), expireLe, secret.valeur()), expireLe);
    }

    @Override
    public CodeRemiseEnvoye renvoyerCode(String email, Long id) {
        Livraison c = enRoute(email, id);
        Instant prochain = codesRemise.renvoyer(c);
        return new CodeRemiseEnvoye(CodeRemiseServiceImpl.destinationMasquee(c.getClient()), prochain);
    }

    /** Commande du client, verrouillee, colis a bord ; sinon 404 (autre client) ou 409. */
    private Livraison enRoute(String email, Long id) {
        Livraison c = commandes.verrouiller(id).filter(l -> l.getClient().getEmail().equals(email)).orElseThrow(MarketplaceException::absent);
        if (!AffectationMissionServiceImpl.EN_ROUTE_VERS_CLIENT.contains(c.getStatut()))
            throw MarketplaceException.conflit("La remise est possible quand le livreur a récupéré votre commande.");
        return c;
    }
}
