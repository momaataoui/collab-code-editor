// Configuration de Monaco Editor pour fonctionner SANS Internet.
//
// Par défaut, @monaco-editor/react télécharge Monaco depuis un CDN (Internet).
// Ici on lui donne la copie installée dans node_modules (paquet "monaco-editor"),
// pour que l'application marche hors ligne (ex. : démo devant le professeur).
//
// Remarque : Monaco utilise des "workers" (programmes en arrière-plan qui gardent
// l'éditeur fluide). Depuis la version 0.5x, Monaco les crée lui-même et Vite les
// intègre automatiquement : aucune configuration supplémentaire n'est nécessaire.
import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor'

loader.config({ monaco })
