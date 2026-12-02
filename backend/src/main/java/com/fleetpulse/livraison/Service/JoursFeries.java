package com.fleetpulse.livraison.Service;

import java.time.LocalDate;
import java.time.MonthDay;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Jours feries tunisiens (prevision de la demande, US-804) : memes dates que les notebooks et le service d'IA.
 * Fetes fixes calculees ; fetes religieuses (calendrier lunaire) approximatives, a verifier et completer chaque annee.
 */
public final class JoursFeries {
    private static final Map<MonthDay, String> FIXES = Map.of(
            MonthDay.of(1, 1), "Jour de l'an", MonthDay.of(1, 14), "Fête de la révolution", MonthDay.of(3, 20), "Fête de l'indépendance",
            MonthDay.of(4, 9), "Journée des martyrs", MonthDay.of(5, 1), "Fête du travail", MonthDay.of(7, 25), "Fête de la République",
            MonthDay.of(8, 13), "Fête de la femme", MonthDay.of(10, 15), "Fête de l'évacuation", MonthDay.of(12, 17), "Fête de la révolution");
    /** A verifier chaque annee (Aid el-Fitr, Aid el-Idha, Ras el am el hejri, Mouled). */
    private static final Map<LocalDate, String> RELIGIEUX = Map.ofEntries(
            Map.entry(LocalDate.of(2026, 3, 20), "Aïd el-Fitr"), Map.entry(LocalDate.of(2026, 3, 21), "Aïd el-Fitr"),
            Map.entry(LocalDate.of(2026, 5, 27), "Aïd el-Idha"), Map.entry(LocalDate.of(2026, 5, 28), "Aïd el-Idha"),
            Map.entry(LocalDate.of(2026, 6, 16), "Ras el am el hejri"), Map.entry(LocalDate.of(2026, 8, 25), "Mouled"),
            Map.entry(LocalDate.of(2027, 3, 10), "Aïd el-Fitr"), Map.entry(LocalDate.of(2027, 3, 11), "Aïd el-Fitr"),
            Map.entry(LocalDate.of(2027, 5, 17), "Aïd el-Idha"), Map.entry(LocalDate.of(2027, 5, 18), "Aïd el-Idha"),
            Map.entry(LocalDate.of(2027, 6, 6), "Ras el am el hejri"), Map.entry(LocalDate.of(2027, 8, 15), "Mouled"));

    private JoursFeries() { }

    public static boolean estFerie(LocalDate jour) { return libelle(jour).isPresent(); }

    public static Optional<String> libelle(LocalDate jour) {
        if (jour == null) return Optional.empty();
        String religieux = RELIGIEUX.get(jour);
        return Optional.ofNullable(religieux != null ? religieux : FIXES.get(MonthDay.from(jour)));
    }

    static Set<LocalDate> religieux() { return RELIGIEUX.keySet(); }
}
