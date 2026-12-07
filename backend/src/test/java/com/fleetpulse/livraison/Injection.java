package com.fleetpulse.livraison;

import jakarta.annotation.PostConstruct;
import java.lang.reflect.Method;
import org.springframework.test.util.ReflectionTestUtils;

/** Tests sans Spring : remplit les champs @Autowired / @Value d'un composant, puis lance sa methode @PostConstruct. */
public final class Injection {
    private Injection() { }

    /** champs : nom, valeur, nom, valeur... */
    public static <T> T injecter(T composant, Object... champs) {
        for (int i = 0; i < champs.length; i += 2) ReflectionTestUtils.setField((Object) composant, (String) champs[i], champs[i + 1]);
        for (Method m : composant.getClass().getDeclaredMethods())
            if (m.isAnnotationPresent(PostConstruct.class)) ReflectionTestUtils.invokeMethod((Object) composant, m.getName());
        return composant;
    }
}
