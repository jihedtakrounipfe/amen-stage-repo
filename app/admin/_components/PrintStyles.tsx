"use client"

/**
 * Styles d'impression pour les pages admin
 * À inclure dans les layouts ou pages nécessitant une impression de qualité
 */
export function PrintStyles() {
  return (
    <style jsx global>{`
      @media print {
        /* Masquer les éléments non nécessaires à l'impression */
        header,
        nav,
        aside,
        footer,
        button,
        .no-print,
        [data-no-print] {
          display: none !important;
        }

        /* Forcer fond blanc et texte noir */
        body {
          background: white !important;
          color: black !important;
        }

        /* Optimiser les cards pour l'impression */
        div[class*="Card"],
        div[class*="card"] {
          border: 1px solid #ddd !important;
          box-shadow: none !important;
          page-break-inside: avoid;
          margin-bottom: 1rem;
        }

        /* Tables */
        table {
          page-break-inside: auto;
          border-collapse: collapse;
          width: 100%;
        }

        tr {
          page-break-inside: avoid;
          page-break-after: auto;
        }

        thead {
          display: table-header-group;
        }

        /* Titres */
        h1,
        h2,
        h3 {
          page-break-after: avoid;
          color: black !important;
        }

        /* Links */
        a {
          text-decoration: underline;
        }

        a[href^="http"]:after {
          content: " (" attr(href) ")";
          font-size: 0.8em;
          color: #666;
        }

        /* Images */
        img {
          max-width: 100% !important;
          page-break-inside: avoid;
        }

        /* Marges de page */
        @page {
          margin: 1.5cm;
          size: A4;
        }

        /* Textes mutés plus visibles en impression */
        .text-muted-foreground,
        [class*="text-gray"] {
          color: #555 !important;
        }
      }
    `}</style>
  )
}


