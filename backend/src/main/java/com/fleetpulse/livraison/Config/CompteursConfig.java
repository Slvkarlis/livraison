package com.fleetpulse.livraison.Config;

import com.fleetpulse.livraison.Security.LimiteurConnexion;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Stockage des compteurs d'echecs de connexion : la memoire du processus (Redis s'y substitue quand il est actif, docs/REDIS.md). */
@Configuration
public class CompteursConfig {
    @Bean
    LimiteurConnexion.CompteursEchecs compteursEchecs() {
        return new LimiteurConnexion.EnMemoire();
    }
}
