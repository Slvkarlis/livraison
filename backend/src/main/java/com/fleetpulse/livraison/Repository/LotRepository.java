package com.fleetpulse.livraison.Repository;

import com.fleetpulse.livraison.Model.Lot;
import com.fleetpulse.livraison.Model.enums.StatutLivraison;
import com.fleetpulse.livraison.Model.enums.StatutLot;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface LotRepository extends JpaRepository<Lot, Long> {
    List<Lot> findAllByStatutOrderByIdAsc(StatutLot statut);
    /**
     * Lots aux statuts donnes contenant encore une commande a l'un des statuts donnes. Les lots ACCEPTE restent ACCEPTE
     * apres livraison : sans ce filtre, la supervision relisait tout l'historique (une requete par lot).
     */
    @Query("select l from Lot l where l.statut in :statuts and exists "
            + "(select c.id from Livraison c where c.lot = l and c.statut in :statutsCommande) order by l.id desc")
    List<Lot> avecCommandesActives(Collection<StatutLot> statuts, Collection<StatutLivraison> statutsCommande);

    /** Lots d'un coursier au statut donne contenant encore une commande a l'un des statuts donnes. */
    @Query("select l from Lot l where l.livreur.id = :livreurId and l.statut = :statut and exists "
            + "(select c.id from Livraison c where c.lot = l and c.statut in :statutsCommande) order by l.accepteLe asc")
    List<Lot> duLivreurAvecCommandesActives(Long livreurId, StatutLot statut, Collection<StatutLivraison> statutsCommande);

    // Un lot est pris par un seul coursier : acceptation, refus et expiration sont serialises
    @Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from Lot l where l.id = :id")
    Optional<Lot> verrouiller(Long id);
}
