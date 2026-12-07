package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.CommandePartenaireDto.CommandeDetail;
import com.fleetpulse.livraison.Dto.CommandePartenaireDto.CommandeResume;
import com.fleetpulse.livraison.Dto.CommandePartenaireDto.EtiquetteColis;
import com.fleetpulse.livraison.Dto.CommandePartenaireDto.RefusRequest;
import com.fleetpulse.livraison.Dto.CommandePartenaireDto.TempsPreparationRequest;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import java.util.List;

/** Commandes recues par le partenaire connecte (US-2B1) et sa decision (US-2B2). */
public interface CommandePartenaireService {
    List<CommandeResume> lister(String email, List<StatutLivraison> statuts);

    CommandeDetail detail(String email, Long id);

    CommandeDetail accepter(String email, Long id, TempsPreparationRequest r);

    CommandeDetail commencerPreparation(String email, Long id);

    CommandeDetail ajusterPreparation(String email, Long id, TempsPreparationRequest r);

    CommandeDetail marquerPrete(String email, Long id);

    EtiquetteColis etiquette(String email, Long id);

    CommandeDetail refuser(String email, Long id, RefusRequest r);
}
