# Guide de Déploiement Complet (A à Z) - COCPEH

Ce guide vous explique étape par étape comment déployer votre site web COCPEH (Node.js, SQLite et frontend statique) en ligne, que ce soit gratuitement ou de manière professionnelle.

---

## 🏗️ Ce qui a été préparé pour le déploiement

Avant de commencer, voici les modifications qui ont été apportées à vos fichiers locaux pour rendre le déploiement simple et sécurisé :
1. **`.gitignore` mis à jour** : Les fichiers de base de données locaux (`data.db`, `data.db-wal`, `data.db-shm`) ont été ajoutés aux fichiers ignorés. Cela évite d'envoyer votre base de données locale ou vos mots de passe de test sur GitHub. Le serveur de production créera sa propre base de données vierge et sécurisée au premier démarrage.
2. **`package.json` créé à la racine** : Un fichier a été ajouté à la racine de votre dossier `cocpeh-site`. Il indique automatiquement aux hébergeurs (comme Render ou Railway) d'installer les dépendances du dossier `backend` et de lancer le serveur.
3. **`push.bat` mis à jour** : La commande `git add .` a été ajoutée au début du script pour s'assurer que les nouveaux fichiers (comme le fichier `package.json` racine et le présent guide) soient pris en compte lors de l'envoi sur GitHub.

---

## 🛠️ Étape 1 : Envoyer votre code sur GitHub

Votre hébergeur se connectera directement à votre dépôt GitHub pour récupérer et déployer le code.

1. Double-cliquez sur le fichier `push.bat` situé dans le dossier `cocpeh-site`.
2. Ce script va :
   * Ajouter tous les nouveaux fichiers.
   * Créer un commit nommé `"Initial_commit_of_COCPEH_site"`.
   * Pousser le tout sur votre dépôt GitHub : `https://github.com/Verlainesanon/Site-web-COCEPH.git`.

*Note: Si c'est la première fois ou si Git demande des identifiants, suivez les invites de la console pour vous connecter à GitHub.*

---

## ☁️ Étape 2 : Option Gratuite (sur Render)

Render permet d'héberger des serveurs Node.js gratuitement. C'est l'option la plus simple pour tester le site en ligne.

### Les étapes de configuration :
1. Rendez-vous sur [Render.com](https://render.com) et créez un compte gratuit (connectez-vous de préférence avec votre compte GitHub).
2. Sur votre tableau de bord Render, cliquez sur le bouton **New +** puis choisissez **Web Service**.
3. Associez votre compte GitHub et sélectionnez votre dépôt `Site-web-COCEPH`.
4. Remplissez les informations suivantes :
   * **Name** : `cocpeh-site` (ou le nom de votre choix).
   * **Region** : Choisissez la région la plus proche de votre public (par exemple, *Oregon* ou *Frankfurt*).
   * **Branch** : `main`.
   * **Root Directory** : *Laissez vide* (grâce au `package.json` que nous avons créé à la racine).
   * **Runtime** : `Node`.
   * **Build Command** : `npm run build`
   * **Start Command** : `npm start`
   * **Instance Type** : `Free` (Gratuit).
5. Déroulez la page et cliquez sur le bouton **Advanced** pour ajouter les **Environment Variables** (Variables d'environnement) suivantes :
   * `NODE_ENV` : `production`
   * `PORT` : `3001`
   * `JWT_SECRET` : Saisissez une clé secrète longue et aléatoire (ex: `un-secret-super-long-et-aleatoire-pour-le-pdg-2026`). **C'est cette clé qui sécurise vos tokens d'administration.**
6. Cliquez sur **Create Web Service**.

> **⚠️ AVERTISSEMENT IMPORTANT : Limites de Render Gratuit**
> 1. Le serveur s'endort après 15 minutes d'inactivité. La première visite après une pause peut mettre 30 à 50 secondes à charger (le temps que le serveur se réveille).
> 2. **Stockage éphémère** : À chaque fois que le serveur s'endort ou redémarre, le fichier de base de données `data.db` est réinitialisé. Les modifications faites dans l'administration (projets créés, actualités, messages reçus) seront **perdues**.
> 
> *Pour conserver vos données de manière permanente sur Render, vous devez utiliser leur offre payante (à partir de 7$/mois) et configurer un disque persistant (Persistent Disk) d'au moins 1 Go (5$/mois) connecté sur le dossier `/opt/render/project/src/backend/db`.*

---

## 🛡️ Étape 3 : Option Professionnelle & Durable (sur un VPS - 4 à 5 €/mois)

Pour un vrai site de production sans coupure et où les données SQLite sont conservées de manière sécurisée et permanente, l'achat d'un **VPS** (Serveur Privé Virtuel) est la meilleure solution.

Des hébergeurs comme **Hostinger**, **OVH**, **Hetzner** ou **DigitalOcean** proposent des VPS de démarrage pour environ 4 à 5 € par mois.

### Étapes pour déployer sur un VPS Linux (Ubuntu) :

#### 1. Se connecter au serveur via SSH
Utilisez votre terminal (ou PowerShell sur Windows) pour vous connecter à votre VPS avec l'adresse IP fournie par l'hébergeur :
```bash
ssh root@IP_DE_VOTRE_SERVEUR
```

#### 2. Installer Node.js et Git
Mettez à jour le serveur et installez les outils nécessaires :
```bash
sudo apt update && sudo apt upgrade -y
sudo apt install git -y

# Installer Node.js (via NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

#### 3. Récupérer le code du projet
Clonez votre dépôt GitHub dans le dossier `/var/www/` :
```bash
cd /var/www
git clone https://github.com/Verlainesanon/Site-web-COCEPH.git cocpeh-site
cd cocpeh-site
```

#### 4. Installer les dépendances et configurer l'environnement
Installez les modules Node.js du serveur :
```bash
# Installation des dépendances du backend
npm run build
```
Créez ensuite le fichier de configuration `.env` sécurisé pour la production :
```bash
nano backend/.env
```
Ajoutez-y les lignes suivantes :
```env
JWT_SECRET=mettez_ici_une_cle_tres_longue_et_aleatoire
PORT=3001
NODE_ENV=production
```
*(Appuyez sur `Ctrl+O` puis `Entrée` pour sauvegarder, et `Ctrl+X` pour quitter nano).*

#### 5. Configurer PM2 (Gestionnaire de processus)
PM2 permet de faire tourner votre serveur Node.js en arrière-plan et de le relancer automatiquement si le VPS redémarre ou si l'application plante.
```bash
# Installer PM2 globalement
sudo npm install pm2 -g

# Démarrer l'application avec PM2
pm2 start backend/server.js --name "cocpeh-backend"

# Configurer le démarrage automatique au boot du serveur
pm2 startup
# (Copiez-collez la ligne de commande que PM2 vous affiche à l'écran pour valider)

# Sauvegarder l'état actuel de PM2
pm2 save
```

#### 6. Configurer Nginx (Serveur Web inverse et SSL Gratuit)
Nginx va intercepter les requêtes arrivant sur le port standard (80 pour HTTP, 443 pour HTTPS) et les rediriger vers votre application Node.js (port 3001).

```bash
# Installer Nginx
sudo apt install nginx -y

# Créer un fichier de configuration pour votre site
sudo nano /etc/nginx/sites-available/cocpeh
```

Collez-y la configuration suivante (remplacez `votre-domaine.org` par votre vrai nom de domaine acheté au préalable) :
```nginx
server {
    listen 80;
    server_name votre-domaine.org www.votre-domaine.org;

    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Activez le site et redémarrez Nginx :
```bash
sudo ln -s /etc/nginx/sites-available/cocpeh /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### 7. Installer le certificat SSL (HTTPS Gratuit)
Utilisez Certbot pour obtenir un certificat SSL Let's Encrypt gratuit et sécuriser la connexion de vos utilisateurs (cadenas vert) :
```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d votre-domaine.org -d www.votre-domaine.org
```
Suivez les instructions à l'écran (choisissez l'option pour rediriger automatiquement tout le trafic HTTP vers HTTPS).

Votre site est maintenant en ligne, sécurisé, et vos données SQLite ne seront jamais perdues !
