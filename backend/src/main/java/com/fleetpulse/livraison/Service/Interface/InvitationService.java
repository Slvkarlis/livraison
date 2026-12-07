package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.ProspectDto.BrouillonInvitation;
import com.fleetpulse.livraison.Dto.ProspectDto.EnvoiInvitation;
import com.fleetpulse.livraison.Dto.ProspectDto.InvitationVue;
import java.util.List;

/** Invitation d'un commerce a devenir partenaire. */
public interface InvitationService {
    BrouillonInvitation brouillon(Long id);

    InvitationVue envoyer(Long id, EnvoiInvitation r, String auteur);

    List<InvitationVue> historique(Long id);
}
