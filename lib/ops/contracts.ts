/** Types de contrat de l'équipe (partagés entre les écrans serveur et le formulaire). */
export const CONTRACT_TYPES = [
  { value: "CDI", label: "CDI", hint: "Salarié permanent : bulletin de paie, CNSS, congés." },
  { value: "CDD", label: "CDD", hint: "Contrat à durée déterminée : précisez la date de fin." },
  { value: "VACATAIRE", label: "Vacataire", hint: "Payé à la vacation." },
  { value: "COMMISSION", label: "Commission", hint: "Rémunéré surtout à la commission sur ventes." },
  { value: "GERANT", label: "Gérant / associé", hint: "Sans contrat de travail : pas de bulletin de paie ni de CNSS salarié." },
  { value: "EXTRA", label: "Extra", hint: "Mission ciblée ou remplacement, payé à la journée." },
] as const
