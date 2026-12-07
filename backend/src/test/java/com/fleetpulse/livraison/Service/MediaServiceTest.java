package com.fleetpulse.livraison.Service;

import static com.fleetpulse.livraison.support.DonneesTest.partenaire;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.fleetpulse.livraison.Dto.MarketplaceDto.MediaRequest;
import com.fleetpulse.livraison.Model.ImageMedia;
import com.fleetpulse.livraison.Repository.ImageMediaRepository;
import com.fleetpulse.livraison.Service.Interface.CatalogueService;
import com.fleetpulse.livraison.Service.InterfaceImpl.MediaServiceImpl;
import java.util.Base64;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MediaServiceTest {
    @Mock ImageMediaRepository medias;
    @Mock CatalogueService catalogue;
    @InjectMocks MediaServiceImpl service;

    @Test
    void televersementPngValideEtRejetFormatsInconnus() {
        when(catalogue.titulaire("partenaire@test.tn")).thenReturn(partenaire());
        when(medias.save(any())).thenAnswer(i -> i.getArgument(0));

        byte[] pngMinimal = new byte[] {
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
        };
        String b64 = "data:image/png;base64," + Base64.getEncoder().encodeToString(pngMinimal);
        var vue = service.enregistrer("partenaire@test.tn", new MediaRequest(b64));
        assertTrue(vue.url().matches("^/media/[a-f0-9]{32}$"));

        String id = vue.url().substring("/media/".length());
        ImageMedia stocke = new ImageMedia();
        stocke.setId(id);
        stocke.setContentType("image/png");
        stocke.setContenu(pngMinimal);
        when(medias.findById(id)).thenReturn(Optional.of(stocke));
        assertEquals("image/png", service.lire(id).getContentType());

        byte[] texteHtml = "<html>pas une image</html>".getBytes();
        assertThrows(IllegalArgumentException.class,
                () -> service.enregistrer("partenaire@test.tn", new MediaRequest(Base64.getEncoder().encodeToString(texteHtml))));
        assertThrows(IllegalArgumentException.class, () -> MediaServiceImpl.normaliserUrlImage("javascript:alert(1)"));
        assertEquals("", MediaServiceImpl.normaliserUrlImage("   "));
        assertNull(MediaServiceImpl.normaliserUrlImage(null));
        assertEquals("/media/0123456789abcdef0123456789abcdef",
                MediaServiceImpl.normaliserUrlImage(" /media/0123456789abcdef0123456789abcdef "));
        assertEquals("https://cdn.exemple.tn/logo.png",
                MediaServiceImpl.normaliserUrlImage("https://cdn.exemple.tn/logo.png"));
    }
}
