/* Ardoise en ligne : liaison avec la base de données Supabase.
   Remplacez les deux valeurs ci-dessous par celles de votre projet Supabase : bouton « Connect »
   en haut du projet (ou Project Settings → Data API pour l'adresse, Project Settings → API Keys
   pour la clé « publishable »). Ces deux valeurs sont publiques par nature : elles peuvent figurer
   dans un dépôt GitHub public. N'y mettez jamais la clé secrète (sb_secret_…). */
window.ARDOISE_CONFIG = {
  supabaseUrl: "https://nxcxghqjkynsqewwzvfu.supabase.co",
  supabaseKey: "sb_publishable_okCWsfwoMYoV6MkTf1zoYw_fgU6lYJ4",
  name: "Ardoise",  // facultatif : nom affiché sur l'écran de connexion, par exemple "Ardoise de la classe"
  // domain: "ardoise.invalid",  // ne changer qu'en cas de refus de Supabase, avant le premier compte (voir LISEZMOI.md)
};
