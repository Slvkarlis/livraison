package com.fleetpulse.livraison.Service.Interface;

import com.fleetpulse.livraison.Dto.LivraisonResponse;
import java.util.List;

/** Lecture des livraisons : toutes, ou celles d'un client. */
public interface LivraisonService {
    List<LivraisonResponse> listAll();

    List<LivraisonResponse> listForClient(String clientEmail);
}
