package com.fleetpulse.livraison.Config;

import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.stereotype.Component;

@Component
public class ModeDemonstration {
    @Value("${app.demo.enabled:false}") private boolean active;
    @Autowired private Environment environment;
    private boolean actif;
    @PostConstruct
    void initialiser() {
        actif = active && environment.acceptsProfiles(Profiles.of("dev", "demo"))
                && !environment.acceptsProfiles(Profiles.of("prod", "production"));
    }
    public boolean estActif() { return actif; }
}
