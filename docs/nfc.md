# Tarjeta en un chip NFC (sticker o carnet)

La tarjeta digital se abre con un enlace corto (por ejemplo `https://tarjetas.tas.example/AbC1234`).
Un chip NFC solo guarda ese enlace: al acercar el teléfono, se abre la tarjeta. No hace falta
instalar nada en el teléfono de quien la lee.

## Qué comprar
- Stickers o tarjetas **NTAG213** (144 bytes, alcanza de sobra para un enlace) o **NTAG215** (504 bytes).
  Cualquiera de los dos sirve; el 213 es más barato.
- Si lo pegas en metal (carnet, celular con funda metálica), compra la versión "anti-metal" (con capa de ferrita).
- Compra uno de más por vendedor para equivocaciones: un chip se puede regrabar, pero se puede bloquear por error.

## Obtener el enlace
1. Entra al panel, abre la tarjeta del vendedor (**People** > **Edit**).
2. Pestaña **Ventas** > sección **Enlace NFC** > **Copiar enlace NFC**.
   (La tarjeta tiene que estar guardada: el enlace usa su código corto.)

## Grabar el chip con un iPhone (app NFC Tools)
1. Instala **NFC Tools** (gratis) desde la App Store. iPhone XS o más nuevo.
2. Abre la app > pestaña **Write** > **Add a record** > **URL / URI**.
3. Pega el enlace y confirma con **OK**.
4. Pulsa **Write**, y acerca la parte superior del iPhone al chip sin moverlo hasta que diga "Write completed".
5. Prueba: sal de la app y acerca el teléfono al chip; debe aparecer la notificación para abrir la tarjeta.

Con Android funciona igual (NFC Tools > Write > Add a record > URL/URI > Write).

## Consejos
- Usa el enlace **corto** (`/CODIGO`), no el que lleva `/organizacion/vendedor`: si cambia el nombre, el corto no cambia.
- No actives "Make read-only" (bloqueo) hasta estar seguro de que el enlace es el definitivo: es irreversible.
- Coloca el sticker en la parte de atrás del carnet, sin papel metálico encima.
- Si cambias de dominio, hay que regrabar los chips; por eso conviene usar un dominio propio estable.
