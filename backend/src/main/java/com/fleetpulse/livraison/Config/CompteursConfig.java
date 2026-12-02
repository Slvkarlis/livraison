package com.fleetpulse.livraison.Config;

import com.fleetpulse.livraison.Security.LimiteurConnexion;
import com.fleetpulse.livraison.Security.RedisCompteursEchecs;
import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Compteurs d'echecs de connexion : Redis quand il est actif et repond, sinon la memoire du processus
 * (le choix est fait a chaque appel : un Redis qui tombe ne bloque pas les connexions). docs/REDIS.md.
 */
@Configuration
public class CompteursConfig {
    @Bean
    LimiteurConnexion.CompteursEchecs compteursEchecs(RedisFleetPulse redis) {
        return new RedisCompteursEchecs(redis, new LimiteurConnexion.EnMemoire(), Clock.systemUTC());
    }
}
