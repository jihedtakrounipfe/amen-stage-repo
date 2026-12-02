# Guide : Gestion des Ventes - Directes (B2C) et Triangulaires

## Vue d'ensemble du système

Le système gère **deux types de ventes** :

### 1. **Vente Directe (B2C)** 
```
┌──────────────┐         ┌─────────────┐
│ Votre Société│  ────>  │   Client    │
│  (Vendeur)   │         │   Final     │
└──────────────┘         └─────────────┘
```
- ✅ **Oui, le système peut gérer les ventes directes B2C !**
- Vente directe de votre société au client final
- Pas besoin de partenaire (optionnel)
- Idéal pour les ventes B2C classiques

### 2. **Vente Triangulaire** - Vente via un intermédiaire
```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│  Partenaire │  ────>  │ Votre Société│  ────>  │   Client    │
│ (Fournisseur)│       │  (Intermediaire)│      │   Final     │
└─────────────┘         └──────────────┘         └─────────────┘
```
- Vente via un partenaire (fournisseur/commerçant)
- Votre société agit comme intermédiaire
- Partenaire recommandé (pour traçabilité)

---

## 📋 Étapes pour créer une vente directe B2C Voitures

### **Étape 1 : Prérequis - Vérifier/Créer les éléments nécessaires**

#### 1.1. Vérifier qu'un véhicule existe dans le catalogue
- **Navigation** : `Dashboard` → `CMS / Site Web` → `Véhicules`
- **Action** : Vérifier qu'au moins un véhicule est disponible
- **Si aucun véhicule** : Cliquer sur "Nouveau véhicule" et créer un véhicule

#### 1.2. Vérifier/Créer un client ⚠️ IMPORTANT
- **Navigation** : `Dashboard` → `Paramètres` → `Utilisateurs`
- **Action** : Vérifier qu'au moins un utilisateur avec le rôle `CLIENT` existe
- **Si aucun client** : 
  - Cliquer sur le formulaire "Créer un utilisateur" en haut de la page
  - Remplir :
    - **Email** (obligatoire) : ex. `client@example.com`
    - **Nom** (optionnel) : ex. `Jean Dupont`
    - **Mot de passe** (obligatoire)
    - **Rôle Legacy** : Sélectionner **`CLIENT`** dans le menu déroulant
  - Cliquer sur "Créer l'utilisateur"
- ⚠️ **Note importante** : 
  - Les **clients** sont des **utilisateurs** avec le rôle `CLIENT`
  - Ils sont gérés dans **`Paramètres` → `Utilisateurs`**, **PAS** dans "Partenaires"
  - Les **partenaires** (commerçants, fournisseurs, transporteurs) sont différents des clients

#### 1.3. Partenaire (OPTIONNEL pour vente directe)
- ⚠️ **Pour une vente directe B2C, le partenaire n'est PAS requis**
- Vous pouvez laisser le champ "Partenaire" vide

---

### **Étape 2 : Créer la vente directe B2C**

#### 2.1. Accéder au formulaire de création de vente
- **Navigation** : `Dashboard` → `Ventes` → Cliquer sur le bouton **"Nouvelle vente"** (icône `+`)

#### 2.2. Remplir le formulaire de vente

**Champs obligatoires :**

1. **Type de vente** ⭐
   - Sélectionner : **"Vente directe"** (c'est le type B2C)

2. **Client** ⭐
   - Sélectionner le client final dans la liste déroulante

3. **Type de produit** ⭐
   - Sélectionner : **"Véhicule"** (pour une voiture)

4. **Véhicule** ⭐
   - Sélectionner le véhicule à vendre dans la liste déroulante

5. **Partenaire** (OPTIONNEL)
   - ⚠️ **Pour une vente directe, vous pouvez laisser vide**
   - Ou sélectionner un partenaire si vous souhaitez tracer l'origine du véhicule

6. **Montant** ⭐
   - Entrer le montant de la vente

7. **Date de vente** ⭐
   - Sélectionner la date de la vente

**Champs optionnels :**

8. **Date de livraison**
9. **Notes**

#### 2.3. Soumettre le formulaire
- Cliquer sur le bouton **"Créer la vente"**

---

## 📋 Étapes pour simuler une vente triangulaire

### **Étape 1 : Prérequis - Vérifier/Créer les éléments nécessaires**

#### 1.1. Vérifier qu'un véhicule existe dans le catalogue
- **Navigation** : `Dashboard` → `CMS / Site Web` → `Véhicules`
- **Action** : Vérifier qu'au moins un véhicule est disponible
- **Si aucun véhicule** : Cliquer sur "Nouveau véhicule" et créer un véhicule avec :
  - Marque, Modèle, Année
  - Prix
  - Autres informations requises

#### 1.2. Vérifier/Créer un client ⚠️ IMPORTANT
- **Navigation** : `Dashboard` → `Paramètres` → `Utilisateurs`
- **Action** : Vérifier qu'au moins un utilisateur avec le rôle `CLIENT` existe
- **Si aucun client** : 
  - Cliquer sur le formulaire "Créer un utilisateur" en haut de la page
  - Remplir :
    - **Email** (obligatoire) : ex. `client@example.com`
    - **Nom** (optionnel) : ex. `Jean Dupont`
    - **Mot de passe** (obligatoire)
    - **Rôle Legacy** : Sélectionner **`CLIENT`** dans le menu déroulant
  - Cliquer sur "Créer l'utilisateur"
- ⚠️ **Note importante** : 
  - Les **clients** sont des **utilisateurs** avec le rôle `CLIENT`
  - Ils sont gérés dans **`Paramètres` → `Utilisateurs`**, **PAS** dans "Partenaires"
  - Les **partenaires** (commerçants, fournisseurs, transporteurs) sont différents des clients

#### 1.3. Vérifier/Créer un partenaire (pour la vente triangulaire)
- **Navigation** : `Dashboard` → `Partenaires` → `Tous les partenaires`
- **Action** : Vérifier qu'un partenaire actif existe (type : `FOURNISSEUR` ou `COMMERCANT`)
- **Si aucun partenaire** : 
  - Cliquer sur "Nouveau partenaire"
  - Remplir les informations :
    - Nom du partenaire
    - Type : `FOURNISSEUR` ou `COMMERCANT` (pour vente triangulaire)
    - Statut : `Actif`
    - Informations de contact

---

### **Étape 2 : Créer la vente triangulaire**

#### 2.1. Accéder au formulaire de création de vente
- **Navigation** : `Dashboard` → `Ventes` → Cliquer sur le bouton **"Nouvelle vente"** (icône `+`)

#### 2.2. Remplir le formulaire de vente

**Champs obligatoires :**

1. **Type de vente** ⭐
   - Sélectionner : **"Trading triangulaire"**
   - ⚠️ C'est ce champ qui définit que c'est une vente triangulaire

2. **Client** ⭐
   - Sélectionner le client final dans la liste déroulante
   - C'est la personne qui achète la voiture

3. **Type de produit** ⭐
   - Sélectionner : **"Véhicule"** (pour une voiture)

4. **Véhicule** ⭐
   - Sélectionner le véhicule à vendre dans la liste déroulante
   - Format affiché : `Marque Modèle Année - Prix USD`

5. **Partenaire (pour triangulaire)** ⭐
   - **IMPORTANT** : Sélectionner le partenaire qui fournit le véhicule
   - C'est l'intermédiaire dans la transaction triangulaire
   - Si aucun partenaire n'est sélectionné, la vente sera créée mais sans référence au partenaire

6. **Montant** ⭐
   - Entrer le montant de la vente (ex: `50000`)

7. **Date de vente** ⭐
   - Sélectionner la date de la vente

**Champs optionnels :**

8. **Date de livraison**
   - Date prévue de livraison au client

9. **Notes**
   - Ajouter des notes sur la transaction (ex: "Vente triangulaire via partenaire X")

#### 2.3. Soumettre le formulaire
- Cliquer sur le bouton **"Créer la vente"**
- Vous serez redirigé vers la page de détail de la vente créée

---

### **Étape 3 : Vérifier la vente créée**

#### 3.1. Page de détail de la vente
- La page affiche :
  - Numéro de vente (format : `SALE-YYYY-XXX`)
  - Type : **TRIANGULAIRE**
  - Client
  - Véhicule vendu
  - Partenaire associé (si sélectionné)
  - Montant
  - Statut (par défaut : `PENDING`)

#### 3.2. Retour à la liste des ventes
- **Navigation** : `Dashboard` → `Ventes`
- Vous verrez :
  - Statistiques : Nombre de ventes directes vs triangulaires
  - Liste des ventes avec filtres possibles
  - La nouvelle vente triangulaire apparaît dans la liste

---

### **Étape 4 : Workflow complémentaire (optionnel)**

#### 4.1. Lier une commande à la vente (si nécessaire)

**Option 1 : Lors de la création de la vente**
- Dans le formulaire de création de vente, il y a maintenant un champ **"Commande liée (optionnel)"**
- Sélectionner une commande existante dans la liste déroulante
- La vente sera automatiquement liée à cette commande

**Option 2 : Depuis la page de détail de la vente**
- Aller sur la page de détail de la vente créée
- Dans la section "Montant et documents", trouver **"Commande liée"**
- Si aucune commande n'est liée, un menu déroulant apparaît
- Sélectionner une commande dans la liste
- La commande sera automatiquement liée à la vente

**Pourquoi lier une commande ?**
- Suivi logistique : tracer l'approvisionnement du produit/véhicule
- Traçabilité : voir quelle commande a généré cette vente
- Workflow : suivre le cycle complet Commande → Vente → Facture

#### 4.2. Créer un devis (si nécessaire)
- **Navigation** : `Dashboard` → `Facturation` → `Devis` → `Nouveau devis`
- Créer un devis pour le client avant la vente

#### 4.3. Créer une facture (après la vente)
- **Navigation** : `Dashboard` → `Facturation` → `Factures` → `Nouvelle facture`
- Lier la facture à la vente pour la facturation

#### 4.4. Gérer la conformité Dubai (si nécessaire)
- **Navigation** : `Dashboard` → `Conformité Dubai` → `Nouveau dossier`
- Créer un dossier de conformité pour la vente si requis par la réglementation Dubai Free Zone

---

## Points importants à retenir

### ✅ Différences entre vente directe B2C et triangulaire

| Aspect | Vente Directe (B2C) | Vente Triangulaire |
|--------|---------------------|-------------------|
| **Type** | `DIRECTE` | `TRIANGULAIRE` |
| **Partenaire** | **Optionnel** (pas requis) | **Recommandé** (pour tracer l'intermédiaire) |
| **Flux** | **Votre Société → Client** | Partenaire → Votre Société → Client |
| **Utilisation** | ✅ **Vente directe B2C** - Votre société vend directement au client | Vente via un intermédiaire (partenaire) |
| **Cas d'usage** | Vente de votre stock directement aux clients finaux | Vente où vous agissez comme intermédiaire entre un partenaire et le client |
| **Traçabilité** | Traçable directement à votre société | Traçable au partenaire source |

### 🎯 Quand utiliser chaque type ?

**Vente Directe (B2C)** :
- ✅ Vous vendez directement vos véhicules aux clients
- ✅ Pas d'intermédiaire nécessaire
- ✅ Vente classique B2C
- ✅ Votre société est le vendeur principal

**Vente Triangulaire** :
- ✅ Vous agissez comme intermédiaire
- ✅ Un partenaire fournit le véhicule
- ✅ Vous revendez au client final
- ✅ Besoin de tracer le partenaire source

### ⚠️ Validations importantes

1. **Véhicule ou Produit requis** : Vous devez sélectionner soit un véhicule, soit un produit
2. **Client requis** : Un client doit être sélectionné (pour B2C et triangulaire)
3. **Partenaire** :
   - **Vente directe (B2C)** : Optionnel (pas requis)
   - **Vente triangulaire** : Fortement recommandé (pour traçabilité)
4. **Montant requis** : Le montant de la vente doit être renseigné
5. **Type de vente** : Doit être sélectionné (`DIRECTE` ou `TRIANGULAIRE`)

### 📊 Suivi et Analytics

- **Dashboard Analytics** : `Dashboard` → `Analytics & Rapports`
  - Voir les statistiques des ventes triangulaires
  - Pourcentage de ventes triangulaires vs directes
  - Revenus générés

- **Liste des ventes** : `Dashboard` → `Ventes`
  - Filtrer par type : `DIRECTE` ou `TRIANGULAIRE`
  - Voir toutes les ventes triangulaires en un clic

---

## Exemples concrets de simulation

### Exemple 1 : Vente Directe B2C - Mercedes-Benz E-Class 2024

1. **Prérequis vérifiés** :
   - ✅ Véhicule "Mercedes-Benz E-Class 2024" existe dans le catalogue
   - ✅ Client "Jean Dupont" existe
   - ⚠️ Partenaire : **NON REQUIS** (vente directe)

2. **Création de la vente** :
   - Type : **DIRECTE** (B2C)
   - Client : Jean Dupont
   - Type produit : Véhicule
   - Véhicule : Mercedes-Benz E-Class 2024 - 65000 USD
   - Partenaire : **Aucun** (ou optionnel si vous voulez tracer l'origine)
   - Montant : 65000
   - Date : Aujourd'hui
   - Notes : "Vente directe B2C - Client final"

3. **Résultat** :
   - Vente créée avec numéro : `SALE-2024-001`
   - Statut : `PENDING`
   - Type : `DIRECTE`
   - Visible dans la liste des ventes directes
   - ✅ **Votre société vend directement au client**

---

### Exemple 2 : Vente Triangulaire - Mercedes-Benz E-Class 2024

1. **Prérequis vérifiés** :
   - ✅ Véhicule "Mercedes-Benz E-Class 2024" existe dans le catalogue
   - ✅ Client "Jean Dupont" existe
   - ✅ Partenaire "Auto Import Dubai" (type FOURNISSEUR) existe

2. **Création de la vente** :
   - Type : **TRIANGULAIRE**
   - Client : Jean Dupont
   - Type produit : Véhicule
   - Véhicule : Mercedes-Benz E-Class 2024 - 65000 USD
   - Partenaire : Auto Import Dubai (recommandé)
   - Montant : 65000
   - Date : Aujourd'hui
   - Notes : "Vente triangulaire - Partenaire fournit le véhicule depuis Dubai"

3. **Résultat** :
   - Vente créée avec numéro : `SALE-2024-002`
   - Statut : `PENDING`
   - Type : `TRIANGULAIRE`
   - Visible dans la liste des ventes triangulaires
   - Partenaire associé pour traçabilité

---

## Navigation rapide

- **Créer une vente** : `/admin/trading/ventes/new`
- **Liste des ventes** : `/admin/trading/ventes`
- **Ventes directes B2C uniquement** : `/admin/trading/ventes?type=DIRECTE`
- **Ventes triangulaires uniquement** : `/admin/trading/ventes?type=TRIANGULAIRE`
- **Gérer les clients** : `/admin/trading/users` (Paramètres → Utilisateurs)
- **Gérer les partenaires** : `/admin/trading/partenaires`
- **Analytics** : `/admin/trading/analytics`

## ⚠️ Différence importante : Clients vs Partenaires

### **Clients** (Utilisateurs avec rôle CLIENT)
- **Où les trouver** : `Paramètres` → `Utilisateurs`
- **Type** : Utilisateurs finaux qui achètent vos produits/véhicules
- **Rôle** : `CLIENT` dans le système
- **Utilisation** : Sélectionnés comme "Client" lors de la création d'une vente
- **Exemple** : Jean Dupont qui achète une voiture

### **Partenaires** (Business Partners)
- **Où les trouver** : `Partenaires` → `Tous les partenaires`
- **Types** : `FOURNISSEUR`, `COMMERCANT`, `TRANSPORTEUR`
- **Utilisation** : 
  - Sélectionnés comme "Partenaire" dans les ventes triangulaires
  - Utilisés pour tracer l'origine des produits/véhicules
- **Exemple** : Auto Import Dubai (fournisseur) qui vous fournit des véhicules

### **Résumé**
- **Clients** = Utilisateurs finaux (B2C) → Gérés dans `Paramètres` → `Utilisateurs`
- **Partenaires** = Fournisseurs/Commerçants/Transporteurs → Gérés dans `Partenaires`

## 📊 Statistiques et Suivi

Le système affiche séparément :
- **Nombre de ventes directes (B2C)** : Compteur dédié
- **Nombre de ventes triangulaires** : Compteur dédié
- **Pourcentage de chaque type** : Visible dans Analytics
- **Revenus par type** : Traçable dans les rapports

---

## Support et documentation

Pour toute question ou problème :
- Consulter les logs dans la console du navigateur
- Vérifier les permissions RBAC : `trading:ventes:create`, `trading:ventes:read`
- Consulter la documentation des modules dans le dashboard

