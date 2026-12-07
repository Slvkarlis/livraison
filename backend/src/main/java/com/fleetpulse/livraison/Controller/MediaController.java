package com.fleetpulse.livraison.Controller;

import com.fleetpulse.livraison.Model.ImageMedia;
import com.fleetpulse.livraison.Service.Interface.MediaService;
import io.swagger.v3.oas.annotations.Hidden;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lecture publique des images de commerces et produits (affichables dans <Image> mobile sans en-tête Authorization). */
@Hidden
@RestController
@RequestMapping("/media")
public class MediaController {
    @Autowired private MediaService medias;

    @GetMapping("/{id}")
    public ResponseEntity<byte[]> afficher(@PathVariable String id) {
        ImageMedia media = medias.lire(id);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(media.getContentType()))
                .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "default-src 'none'")
                .body(media.getContenu());
    }
}
