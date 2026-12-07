package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.MarketplaceDto.MediaRequest;
import com.fleetpulse.livraison.Dto.MarketplaceDto.MediaVue;
import com.fleetpulse.livraison.Model.ImageMedia;
import com.fleetpulse.livraison.Model.Partenaire;
import com.fleetpulse.livraison.Repository.ImageMediaRepository;
import com.fleetpulse.livraison.Service.Interface.CatalogueService;
import com.fleetpulse.livraison.Service.Interface.MediaService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.util.Base64;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service @Transactional
public class MediaServiceImpl implements MediaService {
    public static final int TAILLE_MAX_OCTETS = 2_000_000;
    @Autowired private ImageMediaRepository medias;
    @Autowired private CatalogueService catalogue;

    @Override
    public MediaVue enregistrer(String email, MediaRequest requete) {
        Partenaire p = catalogue.titulaire(email);
        if (requete == null || requete.base64() == null || requete.base64().isBlank()) {
            throw new IllegalArgumentException("Image encodée en base64 obligatoire.");
        }
        String brut = requete.base64().trim();
        int virgule = brut.indexOf(',');
        if (brut.startsWith("data:") && virgule > 0) {
            brut = brut.substring(virgule + 1);
        }
        byte[] octets;
        try {
            octets = Base64.getMimeDecoder().decode(brut);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Encodage base64 invalide.");
        }
        if (octets.length < 12 || octets.length > TAILLE_MAX_OCTETS) {
            throw new IllegalArgumentException("L'image doit peser au maximum 2 Mo.");
        }
        String type = detecterFormatImage(octets);
        if (type == null) {
            throw new IllegalArgumentException("Format d'image non pris en charge (JPEG, PNG ou WebP uniquement).");
        }
        ImageMedia media = new ImageMedia();
        media.setId(UUID.randomUUID().toString().replace("-", ""));
        media.setPartenaireId(p.getId());
        media.setContentType(type);
        media.setContenu(octets);
        medias.save(media);
        return new MediaVue("/media/" + media.getId());
    }

    @Override
    @Transactional(readOnly = true)
    public ImageMedia lire(String id) {
        if (id == null || !id.matches("^[a-f0-9]{32}$")) {
            throw MarketplaceException.absent();
        }
        ImageMedia media = medias.findById(id).orElseThrow(MarketplaceException::absent);
        // Force le chargement du LOB dans la transaction lecture seule
        int n = media.getContenu().length;
        if (n == 0) throw MarketplaceException.absent();
        return media;
    }

    /** Valide une URL d'image (chemin interne /media/... ou URL https://...). Retourne null si vide (repli illustration). */
    public static String normaliserUrlImage(String url) {
        if (url == null) return null;
        String propre = url.trim();
        if (propre.isEmpty()) return "";
        if (propre.length() > 500) {
            throw new IllegalArgumentException("URL d'image trop longue (500 caractères maximum).");
        }
        if (propre.matches("^/media/[a-f0-9]{32}$") || propre.matches("^https?://\\S+$")) {
            return propre;
        }
        throw new IllegalArgumentException("URL d'image invalide.");
    }

    static String detecterFormatImage(byte[] b) {
        // JPEG : FF D8 FF
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) {
            return "image/jpeg";
        }
        // PNG : 89 50 4E 47 0D 0A 1A 0A
        if ((b[0] & 0xFF) == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) {
            return "image/png";
        }
        // WebP : RIFF....WEBP
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') {
            return "image/webp";
        }
        return null;
    }
}
