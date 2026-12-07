package com.fleetpulse.livraison.Config;

import com.fleetpulse.livraison.Model.DecouverteProspects.Declencheur;
import com.fleetpulse.livraison.Service.Interface.DecouverteProspectsService;
import com.fleetpulse.livraison.Service.Interface.ProspectionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;

/**
 * Prospection sans intervention : decouverte hebdomadaire (OpenStreetMap + score), rattrapage au demarrage si la
 * derniere a plus d'une semaine, et nouveau score chaque nuit (le contexte des zones evolue). Coupe par app.prospection.auto=false.
 */
@Configuration(proxyBeanMethods = false) @EnableScheduling
@ConditionalOnProperty(name = "app.prospection.auto", havingValue = "true", matchIfMissing = true)
public class PlanificateurProspection {
    private static final Logger log = LoggerFactory.getLogger(PlanificateurProspection.class);
    @Autowired private DecouverteProspectsService decouverte;
    @Autowired private ProspectionService prospection;

    @Scheduled(cron = "${app.prospection.decouverte-cron:0 0 3 * * MON}", zone = "Africa/Tunis")
    public void decouvrir() { decouverte.lancerSiLibre(Declencheur.AUTOMATIQUE); }

    /** Une seule fois, peu apres le demarrage : un PC eteint le lundi a 3 h ne doit pas sauter une semaine. */
    @Scheduled(initialDelayString = "${app.prospection.rattrapage-delai-ms:120000}")
    public void rattraper() {
        if (decouverte.enRetard()) decouverte.lancerSiLibre(Declencheur.AUTOMATIQUE);
    }

    @Scheduled(cron = "${app.prospection.score-cron:0 30 3 * * *}", zone = "Africa/Tunis")
    public void noter() {
        try { log.info("Score de nuit : {} prospects notés", prospection.scorer()); }
        catch (RuntimeException e) { log.warn("Score de nuit interrompu : {}", e.getMessage()); }
    }
}
