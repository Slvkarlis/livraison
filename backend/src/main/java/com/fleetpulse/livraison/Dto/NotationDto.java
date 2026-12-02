package com.fleetpulse.livraison.Dto;

import com.fleetpulse.livraison.Model.enums.Role;
import java.time.Instant;
import java.math.BigDecimal;
import java.util.List;

public final class NotationDto {
    private NotationDto() { }
    @io.swagger.v3.oas.annotations.media.Schema(name = "DemandeNotation")
    public record Demande(Role cible, BigDecimal note, String commentaire) { }
    public record NoteVue(Role cible, int note, String commentaire, Instant date) { }
    public record NotesVue(boolean ouverte, List<Role> cibles, List<NoteVue> notes) { }
}
