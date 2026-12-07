package com.fleetpulse.livraison.Service.InterfaceImpl;

import com.fleetpulse.livraison.Dto.FinanceDto.*;
import com.fleetpulse.livraison.Model.BaremeZone;
import com.fleetpulse.livraison.Model.Zone;
import com.fleetpulse.livraison.Model.enums.ActionAudit;
import com.fleetpulse.livraison.Repository.BaremeZoneRepository;
import com.fleetpulse.livraison.Repository.ZoneRepository;
import com.fleetpulse.livraison.Service.CalculsFinanciers;
import com.fleetpulse.livraison.Service.Interface.AuditService;
import com.fleetpulse.livraison.Service.Interface.BaremeService;
import com.fleetpulse.livraison.Service.MarketplaceException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** US-512 : bareme de remuneration des coursiers par zone (base par mission + prix par km), defaut 3 DT + 0,5 DT/km. */
@Service @Transactional
public class BaremeServiceImpl implements BaremeService {
    @Autowired private BaremeZoneRepository baremes;
    @Autowired private ZoneRepository zones;
    @Autowired private AuditService audit;

    @Override
    @Transactional(readOnly = true)
    public Bareme bareme(Long zoneId) {
        if (zoneId == null) return parDefaut();
        return baremes.findByZoneId(zoneId).map(b -> new Bareme(b.getBase(), b.getParKm(), false)).orElseGet(BaremeServiceImpl::parDefaut);
    }

    /** Remuneration d'une mission livree depuis un commerce de cette zone. */
    @Override
    @Transactional(readOnly = true)
    public BigDecimal remuneration(Long zoneId, double distanceKm) {
        Bareme b = bareme(zoneId);
        return CalculsFinanciers.remuneration(b.base(), b.parKm(), distanceKm);
    }

    @Override
    @Transactional(readOnly = true)
    public List<BaremeVue> lister() {
        return zones.findAllByOrderByIdAsc().stream().map(this::vue).toList();
    }

    @Override
    public BaremeVue definir(String email, Long zoneId, BaremeRequest r) {
        if (r == null) throw new IllegalArgumentException("Indiquez la base et le prix par km.");
        BigDecimal base = CalculsFinanciers.montantSaisi(r.base(), "Base par mission");
        BigDecimal parKm = CalculsFinanciers.montantSaisi(r.parKm(), "Prix par km");
        Zone zone = zones.findById(zoneId).orElseThrow(MarketplaceException::absent);
        BaremeZone b = baremes.findByZoneId(zoneId).orElseGet(BaremeZone::new);
        String avant = b.getBase() == null ? "défaut" : b.getBase().toPlainString() + " DT + " + b.getParKm().toPlainString() + " DT/km";
        b.setZone(zone);
        b.setBase(base);
        b.setParKm(parKm);
        b.setModifieLe(Instant.now().truncatedTo(ChronoUnit.MICROS));
        b.setModifiePar(email);
        baremes.save(b);
        audit.enregistrer(ActionAudit.BAREME_MODIFIE, "ZONE", zoneId,
                zone.getNom() + " : " + avant + " → " + base.toPlainString() + " DT + " + parKm.toPlainString() + " DT/km");
        return vue(zone);
    }

    private BaremeVue vue(Zone z) {
        return baremes.findByZoneId(z.getId())
                .map(b -> new BaremeVue(z.getId(), z.getNom(), b.getBase(), b.getParKm(), false, b.getModifieLe()))
                .orElseGet(() -> new BaremeVue(z.getId(), z.getNom(), CalculsFinanciers.BASE_PAR_DEFAUT, CalculsFinanciers.PAR_KM_PAR_DEFAUT, true, null));
    }

    private static Bareme parDefaut() {
        return new Bareme(CalculsFinanciers.BASE_PAR_DEFAUT, CalculsFinanciers.PAR_KM_PAR_DEFAUT, true);
    }
}
