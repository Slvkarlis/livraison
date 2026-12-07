package com.fleetpulse.livraison.Config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Secret facultatif lu dans un fichier de .secrets/ (ignore par git). Relu a chaque usage : une cle ajoutee ou
 * changee est prise en compte sans redemarrer. Le contenu n'est jamais journalise.
 */
public final class SecretLocal {
    private static final Logger log = LoggerFactory.getLogger(SecretLocal.class);
    private SecretLocal() { }

    /** Lignes non vides du fichier, sans espaces autour ni marque d'ordre des octets (Bloc-notes) ; vide si absent. */
    public static List<String> lignes(String fichier) {
        if (fichier == null || fichier.isBlank()) return List.of();
        Path chemin = Path.of(fichier.strip());
        if (!Files.isRegularFile(chemin)) return List.of();
        try {
            return Files.readString(chemin).replace("﻿", "").lines().map(String::strip).filter(l -> !l.isEmpty()).toList();
        } catch (IOException e) {
            log.warn("Secret illisible ({}) : enregistrez le fichier en UTF-8", chemin.getFileName());
            return List.of();
        }
    }
}
