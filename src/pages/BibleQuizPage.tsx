import React, { useState, useEffect, useMemo } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { 
  collection, query, orderBy, onSnapshot, doc, setDoc, updateDoc, 
  serverTimestamp, addDoc, deleteDoc, getDoc, limit, where 
} from 'firebase/firestore';
import { 
  Brain, Trophy, Award, Flame, Sparkles, CheckCircle2, XCircle, 
  BookOpen, HelpCircle, Plus, Trash2, Edit3, RotateCcw, 
  Check, Medal, ArrowRight, Eye, Clock, Share2, Layers, 
  ChevronRight, Star, RefreshCw, BookmarkCheck, Play, User,
  ShieldAlert, Search, Filter, Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { awardBadgeToMember, BadgeDefinition } from '../lib/discipleshipService';
import { BadgeCelebrationModal } from '../components/discipleship/BadgeCelebrationModal';

interface Question {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  verseRef?: string;
}

interface MemoryVerse {
  reference: string;
  text: string;
}

interface Quiz {
  id: string;
  title: string;
  theme: string;
  weekLabel: string;
  difficulty?: 'fácil' | 'médio' | 'difícil';
  sermonDate?: string;
  memoryVerse?: MemoryVerse;
  questions: Question[];
  pointsPerQuestion: number;
  isActive?: boolean;
  createdById?: string;
  createdByName?: string;
  createdAt?: any;
}

interface QuizResponse {
  id: string;
  quizId: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRole?: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  timeTakenSeconds: number;
  answers: number[];
  completedAt?: any;
  isFirstAttempt?: boolean;
  firstAttemptScore?: number;
  lastPracticeScore?: number;
  lastPracticeCorrect?: number;
  lastPracticeAt?: any;
  attemptsCount?: number;
}

interface LeaderboardEntry {
  id: string;
  userId: string;
  userName: string;
  userPhoto?: string;
  userRole?: string;
  totalScore: number;
  quizzesCompleted: number;
  totalCorrect: number;
  currentStreak: number;
  lastQuizCompletedAt?: any;
  memorizedVersesCount?: number;
}

interface BibleQuizPageProps {
  role: string | null;
}

// Preset Quiz Templates & Biblical Games with Points
const PRESET_QUIZZES: Quiz[] = [
  {
    id: "preset_1",
    title: "A Fé que Vence o Medo & Fortalece o Coração",
    theme: "Fé & Confiança em Deus",
    weekLabel: "100 Pontos",
    difficulty: "médio",
    pointsPerQuestion: 25,
    memoryVerse: {
      reference: "Isaías 41:10",
      text: "Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus; eu te fortaleço, e te ajudo, e te sustento com a destra da minha justiça."
    },
    questions: [
      {
        id: "q1",
        question: "Segundo Hebreus 11:1, qual é a definição bíblica de Fé?",
        options: [
          "Apenas um sentimento passageiro no coração",
          "O firme fundamento das coisas que se esperam e a prova das coisas que não se vêem",
          "A certeza de que nunca passaremos por lutas",
          "A repetição contínua de orações prontas"
        ],
        correctAnswer: 1,
        explanation: "Hebreus 11:1 nos ensina que a fé é a substância da nossa esperança e a convicção do invisível.",
        verseRef: "Hebreus 11:1"
      },
      {
        id: "q2",
        question: "Qual discípulo pediu para andar sobre as águas ao ver Jesus?",
        options: ["João", "Tiago", "Pedro", "Tomé"],
        correctAnswer: 2,
        explanation: "Pedro pediu para ir até Jesus sobre as águas e andou enquanto manteve os olhos fixos em Cristo (Mateus 14:28-29).",
        verseRef: "Mateus 14:28-29"
      },
      {
        id: "q3",
        question: "De acordo com Romanos 10:17, como vem a fé?",
        options: [
          "Pelo ouvir a Palavra de Deus",
          "Pelo tempo de conversão",
          "Pela frequência no templo",
          "Pelas obras de caridade"
        ],
        correctAnswer: 0,
        explanation: "A fé é alimentada e gerada em nosso coração quando ouvimos a Palavra de Deus proclamada.",
        verseRef: "Romanos 10:17"
      },
      {
        id: "q4",
        question: "Qual rei da Bíblia orou no templo e teve sua vida acrescentada em 15 anos por causa de sua oração sincera?",
        options: ["Davi", "Ezequias", "Salomão", "Josias"],
        correctAnswer: 1,
        explanation: "O rei Ezequias orou fervorosamente e o Senhor acrescentou 15 anos à sua vida (2 Reis 20:5-6).",
        verseRef: "2 Reis 20:5-6"
      }
    ]
  },
  {
    id: "preset_2",
    title: "O Fruto do Espírito & Vida Cristã",
    theme: "Doutrina & Vida no Espírito",
    weekLabel: "100 Pontos",
    difficulty: "fácil",
    pointsPerQuestion: 25,
    memoryVerse: {
      reference: "Gálatas 5:22-23",
      text: "Mas o fruto do Espírito é: amor, gozo, paz, longanimidade, benignidade, bondade, fé, mansidão, temperança."
    },
    questions: [
      {
        id: "q1",
        question: "Em Gálatas 5:22, quantas virtudes do Fruto do Espírito Santo são explicitamente listadas?",
        options: ["7 virtudes", "9 virtudes no fruto", "12 virtudes", "5 virtudes"],
        correctAnswer: 1,
        explanation: "É um único Fruto com 9 manifestações espirituais (Amor, alegria, paz, paciência, amabilidade, bondade, fidelidade, mansidão e domínio próprio).",
        verseRef: "Gálatas 5:22-23"
      },
      {
        id: "q2",
        question: "Qual é o maior mandamento ensinado por Jesus em Mateus 22:37?",
        options: [
          "Amarás o teu próximo como a ti mesmo",
          "Amarás o Senhor teu Deus de todo o teu coração, de toda a tua alma e de todo o teu entendimento",
          "Guardar todos os sábados",
          "Dar o dízimo de tudo"
        ],
        correctAnswer: 1,
        explanation: "Jesus declarou que este é o primeiro e grande mandamento.",
        verseRef: "Mateus 22:37"
      },
      {
        id: "q3",
        question: "Quem foi o apóstolo conhecido como o 'Apóstolo do Amor' que escreveu três cartas e o Apocalipse?",
        options: ["Paulo", "Pedro", "João", "Barnabé"],
        correctAnswer: 2,
        explanation: "João enfatizou profundamente o amor de Deus em seu Evangelho, Epístolas e Apocalipse.",
        verseRef: "1 João 4:7-8"
      },
      {
        id: "q4",
        question: "Em 1 Coríntios 13:13, entre a Fé, a Esperança e o Amor, qual Paulo afirma ser o maior de todos?",
        options: ["A Fé", "A Esperança", "O Amor", "Todos são iguais"],
        correctAnswer: 2,
        explanation: "Paulo declara categoricamente: 'Agora, pois, permanecem a fé, a esperança e o amor, estes três; mas o maior destes é o amor' (1 Coríntios 13:13).",
        verseRef: "1 Coríntios 13:13"
      }
    ]
  },
  {
    id: "preset_3",
    title: "Parábolas & Ensinamentos de Jesus",
    theme: "Evangelhos & Ministério de Cristo",
    weekLabel: "100 Pontos",
    pointsPerQuestion: 25,
    memoryVerse: {
      reference: "Salmos 119:105",
      text: "Lâmpada para os meus pés é tua palavra, e luz para o meu caminho."
    },
    questions: [
      {
        id: "q1",
        question: "Na Parábola do Semeador, o que representa a semente lançada?",
        options: [
          "As riquezas deste mundo",
          "A Palavra de Deus",
          "As boas obras dos fiéis",
          "Os templos da igreja"
        ],
        correctAnswer: 1,
        explanation: "Em Lucas 8:11, Jesus diz expressamente: 'A semente é a palavra de Deus'.",
        verseRef: "Lucas 8:11"
      },
      {
        id: "q2",
        question: "Na parábola do Filho Pródigo, como o pai recebeu seu filho que retornou arrependido?",
        options: [
          "Com raiva e punição de trabalhos forçados",
          "Exigindo que pagasse tudo o que gastou",
          "Com compaixão, abraços, vestes novas e uma grande festa",
          "Pedindo que ficasse na senzala por 30 dias"
        ],
        correctAnswer: 2,
        explanation: "O pai correu ao encontro do filho, demonstrou compaixão e celebrou seu retorno com júbilo (Lucas 15:20-24).",
        verseRef: "Lucas 15:20-24"
      },
      {
        id: "q3",
        question: "Qual das sementes Jesus comparou com o Reino dos Céus por ser pequena mas crescer até virar árvore?",
        options: ["Semente de trigo", "Semente de mostarda", "Semente de gergelim", "Semente de cevada"],
        correctAnswer: 1,
        explanation: "Jesus usou o grão de mostarda para ilustrar o crescimento extraordinário do Reino dos Céus (Mateus 13:31-32).",
        verseRef: "Mateus 13:31-32"
      },
      {
        id: "q4",
        question: "Na parábola do Bom Samaritano, quem prestou socorro e cuidou das feridas do homem caído na estrada?",
        options: ["O sacerdote", "O levita", "O samaritano misericordioso", "O estalajadeiro sozinho"],
        correctAnswer: 2,
        explanation: "O samaritano teve compaixão, cuidou das feridas com azeite e vinho e o levou à hospedaria (Lucas 10:33-34).",
        verseRef: "Lucas 10:33-34"
      }
    ]
  },
  {
    id: "preset_4",
    title: "Jogo Bíblico: Quem Sou Eu? Enigmas dos Grandes Personagens",
    theme: "Enigmas & Personagens",
    weekLabel: "100 Pontos",
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Hebreus 12:1",
      text: "Portanto nós também, pois que estamos rodeados de uma tão grande nuvem de testemunhas, deixemos todo o embaraço, e o pecado que tão de perto nos rodeia."
    },
    questions: [
      {
        id: "q1",
        question: "Fui engolido por um grande peixe após tentar fugir da ordem de Deus de ir pregar em Nínive. Quem sou eu?",
        options: ["Elias", "Jonas", "Jeremias", "Naum"],
        correctAnswer: 1,
        explanation: "Jonas tentou fugir para Társis, mas após o ventre do peixe foi a Nínive e a cidade inteira se arrependeu (Jonas 1:17).",
        verseRef: "Jonas 1:17"
      },
      {
        id: "q2",
        question: "Fui vendido por meus próprios irmãos como escravo por 20 moedas de prata, mas Deus me exaltou a governador de todo o Egito. Quem sou eu?",
        options: ["Moisés", "Benjamim", "José", "Gideão"],
        correctAnswer: 2,
        explanation: "José declarou a seus irmãos: 'Vós bem intentastes mal contra mim; porém Deus o intentou para bem' (Gênesis 50:20).",
        verseRef: "Gênesis 50:20"
      },
      {
        id: "q3",
        question: "Era um cobrador de impostos de baixa estatura; subi numa figueira brava (sicômoro) para ver Jesus e recebi a salvação na minha casa. Quem sou eu?",
        options: ["Bartimeu", "Zaqueu", "Nicodemos", "Cornélio"],
        correctAnswer: 1,
        explanation: "Jesus disse: 'Zaqueu, desce depressa, porque hoje me convém pousar em tua casa' (Lucas 19:5).",
        verseRef: "Lucas 19:5"
      },
      {
        id: "q4",
        question: "Fui rainha na Pérsia e arrisquei minha vida comparecendo perante o rei sem ser chamada, dizendo 'se perecer, pereci', para livrar o povo judeu do decreto de extermínio. Quem sou eu?",
        options: ["Rute", "Ester", "Sara", "Vasti"],
        correctAnswer: 1,
        explanation: "Ester convocou um jejum de 3 dias e intercedeu bravamente pelo seu povo perante o rei Assuero (Ester 4:16).",
        verseRef: "Ester 4:16"
      },
      {
        id: "q5",
        question: "Persegui os cristãos com furor, mas uma luz resplandecente no caminho de Damasco me cegou e Jesus transformou minha vida para ser apóstolo dos gentios. Quem sou eu?",
        options: ["Estêvão", "Barnabé", "Saulo / Paulo", "Apolo"],
        correctAnswer: 2,
        explanation: "Jesus lhe perguntou: 'Saulo, Saulo, por que me persegues?'. Ele se converteu e se tornou o grande apóstolo Paulo (Atos 9:4).",
        verseRef: "Atos 9:4-6"
      }
    ]
  },
  {
    id: "preset_5",
    title: "Jogo Bíblico: Heróis da Fé & Batalhas Extraordinárias",
    theme: "Batalhas Bíblicas & Fé",
    weekLabel: "100 Pontos",
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "1 Samuel 17:47",
      text: "E saberá toda esta congregação que o Senhor salva, não com espada, nem com lança; porque do Senhor é a guerra, e ele vos entregará na nossa mão."
    },
    questions: [
      {
        id: "q1",
        question: "Quantas pedras lisas o jovem Davi pegou no ribeiro antes de ir ao combate contra o gigante Golias?",
        options: ["1 pedra", "3 pedras", "5 pedras lisas", "7 pedras"],
        correctAnswer: 2,
        explanation: "Davi escolheu 5 pedras lisas do ribeiro e colocou no alforge, mas precisou de apenas uma para derrubar Golias (1 Samuel 17:40).",
        verseRef: "1 Samuel 17:40"
      },
      {
        id: "q2",
        question: "Com quantos homens o Senhor ordenou que Gideão enfrentasse o numeroso exército dos midianitas, após a prova de beber água?",
        options: ["300 homens", "1.000 homens", "10.000 homens", "32.000 homens"],
        correctAnswer: 0,
        explanation: "Deus reduziu o exército de 32 mil para apenas 300 homens para que a glória da vitória fosse unicamente do Senhor (Juízes 7:7).",
        verseRef: "Juízes 7:7"
      },
      {
        id: "q3",
        question: "Quantas voltas o povo de Israel deu ao redor das muralhas de Jericó no sétimo dia antes de elas desabarem?",
        options: ["1 volta", "3 voltas", "7 voltas", "12 voltas"],
        correctAnswer: 2,
        explanation: "No sétimo dia rodearam a cidade 7 vezes; ao toque prolongado das trombetas e ao clamor do povo, os muros caíram (Josué 6:15-20).",
        verseRef: "Josué 6:15-20"
      },
      {
        id: "q4",
        question: "No Monte Carmelo, contra quantos profetas de Baal e de Aserá o profeta Elias clamou até descer fogo do céu do Senhor?",
        options: ["50 profetas", "100 profetas", "450 profetas de Baal (e 400 de Aserá)", "1.000 profetas"],
        correctAnswer: 2,
        explanation: "Elias desafiou os 450 profetas de Baal e o Senhor Deus de Israel respondeu com fogo consumidor sobre o altar (1 Reis 18:19-38).",
        verseRef: "1 Reis 18:19-38"
      },
      {
        id: "q5",
        question: "Qual profeta foi levado em espírito a um vale cheio de ossos secos e profetizou até que neles entrou o fôlego de vida formando um grande exército?",
        options: ["Isaías", "Ezequiel", "Jeremias", "Daniel"],
        correctAnswer: 1,
        explanation: "Ezequiel 37 relata a visão grandiosa do vale de ossos secos restaurados pelo poder da Palavra e do Espírito de Deus.",
        verseRef: "Ezequiel 37:1-10"
      }
    ]
  },
  {
    id: "preset_6",
    title: "Jogo Bíblico: Milagres Extraordinários de Jesus",
    theme: "Evangelhos & Sinais de Poder",
    weekLabel: "100 Pontos",
    difficulty: "fácil",
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Lucas 1:37",
      text: "Porque para Deus nada é impossível."
    },
    questions: [
      {
        id: "q1",
        question: "Onde ocorreu o primeiro milagre registrado de Jesus Cristo, quando transformou a água em vinho?",
        options: ["Em Cafarnaum", "Em Nazaré", "Nas bodas de Caná da Galileia", "Em Jerusalém"],
        correctAnswer: 2,
        explanation: "Jesus manifestou a Sua glória nas bodas de Caná da Galileia a pedido de Maria, transformando a água em vinho excelente (João 2:1-11).",
        verseRef: "João 2:1-11"
      },
      {
        id: "q2",
        question: "Há quantos dias Lázaro já estava na sepultura quando Jesus ordenou: 'Lázaro, vem para fora!'?",
        options: ["1 dia", "2 dias", "3 dias", "4 dias"],
        correctAnswer: 3,
        explanation: "Marta alertou que já cheirava mal pois estava no sepulcro há 4 dias, mas Jesus ressuscitou Lázaro para a glória de Deus (João 11:39-44).",
        verseRef: "João 11:39-44"
      },
      {
        id: "q3",
        question: "Na primeira multiplicação dos pães para 5.000 homens, o que um jovem ofereceu aos discípulos de Jesus?",
        options: ["5 pães de cevada e 2 peixes", "7 pães e alguns peixinhos", "10 pães e 3 peixes", "3 pães e 1 peixe"],
        correctAnswer: 0,
        explanation: "Com 5 pães de cevada e 2 peixes oferecidos com desprendimento, Jesus alimentou a multidão e sobraram 12 cestos cheios (João 6:9-13).",
        verseRef: "João 6:9-13"
      },
      {
        id: "q4",
        question: "Dos 10 leprosos que foram limpos e curados por Jesus a caminho do sacerdote, quantos voltaram para Lhe agradecer e dar glória a Deus?",
        options: ["Todos os 10", "Apenas 1 (um samaritano)", "5 leprosos", "Nenhum"],
        correctAnswer: 1,
        explanation: "Jesus perguntou: 'Não foram dez os limpos? E onde estão os nove?'. Apenas um estrangeiro voltou dando glória a Deus em alta voz (Lucas 17:15-18).",
        verseRef: "Lucas 17:15-18"
      },
      {
        id: "q5",
        question: "O que Jesus disse para repreender o vento e acalmar a tempestade furiosa no Mar da Galileia?",
        options: ["'Não temais, sou Eu'", "'Cala-te, aquieta-te!'", "'Vento, retrocede!'", "'Orai e vigiai'"],
        correctAnswer: 1,
        explanation: "Jesus levantou-se, repreendeu o vento e disse ao mar: 'Cala-te, aquieta-te!'. E o vento aquietou e houve grande bonança (Marcos 4:39).",
        verseRef: "Marcos 4:39"
      }
    ]
  },
  {
    id: "preset_7",
    title: "Jogo Bíblico: Grandes Mulheres de Fé & Virtude",
    theme: "Mulheres Virtuosas",
    weekLabel: "100 Pontos",
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Provérbios 31:30",
      text: "Enganosa é a beleza e vã a formosura, mas a mulher que teme ao Senhor, essa sim será louvada."
    },
    questions: [
      {
        id: "q1",
        question: "Qual jovem moabita demonstrou lealdade inabalável a sua sogra Noemi, dizendo: 'O teu povo é o meu povo e o teu Deus é o meu Deus'?",
        options: ["Orfa", "Rute", "Miriã", "Débora"],
        correctAnswer: 1,
        explanation: "Rute permaneceu fiel a Noemi e ao Senhor, tornando-se bisavó do rei Davi e antepassada de Jesus (Rute 1:16).",
        verseRef: "Rute 1:16"
      },
      {
        id: "q2",
        question: "Quem foi a juíza e profetisa que liderou Israel com coragem e foi à batalha ao lado de Baraque contra o exército de Sísera?",
        options: ["Débora", "Abigail", "Hulda", "Raabe"],
        correctAnswer: 0,
        explanation: "Débora julgava Israel debaixo de uma palmeira e liderou o povo à vitória com fé e coragem (Juízes 4:4-9).",
        verseRef: "Juízes 4:4-9"
      },
      {
        id: "q3",
        question: "Qual mulher orou no templo de Siló com choro e aflição de alma pedindo um filho ao Senhor e gerou o profeta Samuel?",
        options: ["Penina", "Isabel", "Ana", "Raquel"],
        correctAnswer: 2,
        explanation: "Ana derramava sua alma perante o Senhor e consagrou seu filho Samuel ao serviço da casa de Deus (1 Samuel 1:13-20).",
        verseRef: "1 Samuel 1:13-20"
      },
      {
        id: "q4",
        question: "Quem acolheu e escondeu os dois espias de Israel em Jericó pela fé, amarrando um cordão escarlate na janela para salvar sua família?",
        options: ["Raabe", "Lídia", "Marta", "Safira"],
        correctAnswer: 0,
        explanation: "Raabe creu no Deus de Israel e sua casa foi salva; ela é citada com honra na galeria dos heróis da fé (Hebreus 11:31).",
        verseRef: "Hebreus 11:31"
      },
      {
        id: "q5",
        question: "Qual mulher de Filipos, vendedora de tecidos de púrpura, teve o coração aberto pelo Senhor para acolher a pregação de Paulo e seus companheiros?",
        options: ["Priscila", "Febe", "Lídia", "Dorcas"],
        correctAnswer: 2,
        explanation: "Lídia creu, foi batizada com toda a sua família e hospedou com hospitalidade os apóstolos em sua casa (Atos 16:14-15).",
        verseRef: "Atos 16:14-15"
      }
    ]
  },
  {
    id: "preset_8",
    title: "Jogo Bíblico: Sabedoria, Provérbios & Salmos",
    theme: "Sabedoria Prática & Louvor",
    weekLabel: "100 Pontos",
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Provérbios 9:10",
      text: "O temor do Senhor é o princípio da sabedoria, e o conhecimento do Santo a prudência."
    },
    questions: [
      {
        id: "q1",
        question: "Qual rei de Israel, quando o Senhor lhe disse 'Pede o que queres que eu te dê', pediu um coração sábio e prudente para conduzir o povo?",
        options: ["Davi", "Salomão", "Roboão", "Josafá"],
        correctAnswer: 1,
        explanation: "Deus se agradou da oração de Salomão e lhe deu sabedoria inigualável, além de riquezas e honra (1 Reis 3:5-13).",
        verseRef: "1 Reis 3:5-13"
      },
      {
        id: "q2",
        question: "Segundo Provérbios 15:1, como a resposta branda age diante do furor?",
        options: ["Acende a contenda", "Desvia o furor", "Gera rancor", "Não faz diferença"],
        correctAnswer: 1,
        explanation: "'A resposta branda desvia o furor, mas a palavra dura suscita a ira' (Provérbios 15:1).",
        verseRef: "Provérbios 15:1"
      },
      {
        id: "q3",
        question: "Quantos capítulos tem o livro dos Salmos, sendo o Salmo 119 o mais longo e o Salmo 117 o menor de toda a Bíblia?",
        options: ["100 Salmos", "120 Salmos", "150 Salmos", "200 Salmos"],
        correctAnswer: 2,
        explanation: "O livro dos Salmos contém 150 salmos de adoração, petição e louvor inspirados pelo Espírito Santo.",
        verseRef: "Salmo 150:6"
      },
      {
        id: "q4",
        question: "De acordo com o Salmo 23, onde o Bom Pastor prepara uma mesa farta para os Seus servos?",
        options: ["No cimo dos montes", "No palácio real", "Na presença dos meus inimigos", "No templo de ouro"],
        correctAnswer: 2,
        explanation: "'Preparas uma mesa perante mim na presença dos meus inimigos; unges a minha cabeça com óleo, o meu cálice transborda' (Salmo 23:5).",
        verseRef: "Salmo 23:5"
      },
      {
        id: "q5",
        question: "Segundo Provérbios 3:5-6, em quem devemos confiar com todo o nosso coração sem nos apoiar no nosso próprio entendimento?",
        options: ["Nos homens", "No Senhor Deus", "Na força humana", "Nas riquezas"],
        correctAnswer: 1,
        explanation: "'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento. Reconhece-o em todos os teus caminhos, e ele endireitará as tuas veredas' (Provérbios 3:5-6).",
        verseRef: "Provérbios 3:5-6"
      }
    ]
  },
  {
    id: "preset_medio_1",
    title: "Quiz Bíblico Nível Médio: Antigo Testamento & Reis de Israel",
    theme: "Antigo Testamento & Reis",
    weekLabel: "100 Pontos • Nível Médio",
    difficulty: "médio" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "1 Samuel 17:45",
      text: "Davi, porém, disse ao filisteu: Tu vens a mim com espada, e com lança, e com escudo; porém eu vou a ti em nome do Senhor dos Exércitos, o Deus dos exércitos de Israel, a quem tens afrontado."
    },
    questions: [
      {
        id: "q1",
        question: "Como se chamava o vale onde o jovem Davi enfrentou e derrotou o gigante Golias com sua funda?",
        options: ["Vale de Escol", "Vale de Elá (Ela)", "Vale de Josafá", "Vale de Sidim"],
        correctAnswer: 1,
        explanation: "1 Samuel 17:2 registra que Saul e os israelitas se acamparam no Vale de Elá e ordenaram a batalha contra os filisteus.",
        verseRef: "1 Samuel 17:2"
      },
      {
        id: "q2",
        question: "Qual profeta sucedeu a Elias no ministério profético e lhe pediu uma porção dobrada do seu espírito?",
        options: ["Jeremias", "Eliseu", "Micaías", "Obadias"],
        correctAnswer: 1,
        explanation: "Eliseu pediu porção dobrada do espírito de Elias e testemunhou sua subida ao céu num redemoinho (2 Reis 2:9-11).",
        verseRef: "2 Reis 2:9-11"
      },
      {
        id: "q3",
        question: "Qual foi o nome babilônico dado ao jovem Daniel pelo chefe dos oficiais na corte do rei Nabucodonosor?",
        options: ["Sadraque", "Mesaque", "Abede-Nego", "Beltessazar (Beltsasar)"],
        correctAnswer: 3,
        explanation: "Daniel 1:7 relata: 'A Daniel deu o nome de Beltessazar, a Hananias o de Sadraque, a Misael o de Mesaque, e a Azarias o de Abede-Nego'.",
        verseRef: "Daniel 1:7"
      },
      {
        id: "q4",
        question: "Qual rei piedoso de Judá mandou construir um famoso túnel de água na rocha para abastecer Jerusalém e resistir ao cerco assírio?",
        options: ["Rei Josias", "Rei Ezequias", "Rei Asa", "Rei Josafá"],
        correctAnswer: 1,
        explanation: "O rei Ezequias tapou a saída superior das águas de Giom e as fez correr subterraneamente para o ocidente da cidade de Davi (2 Crônicas 32:30).",
        verseRef: "2 Crônicas 32:30"
      },
      {
        id: "q5",
        question: "Em qual monte sagrado Deus desceu em fogo e fumaça para entregar as tábuas dos Dez Mandamentos a Moisés?",
        options: ["Monte Carmelo", "Monte Sinai (Horebe)", "Monte Nebo", "Monte das Oliveiras"],
        correctAnswer: 1,
        explanation: "O Senhor desceu sobre o Monte Sinai no cume do monte e chamou Moisés para lhe entregar a Santa Lei (Êxodo 19:20).",
        verseRef: "Êxodo 19:20"
      }
    ]
  },
  {
    id: "preset_medio_2",
    title: "Quiz Bíblico Nível Médio: Atos dos Apóstolos & Igreja Primitiva",
    theme: "Atos & Avivamento",
    weekLabel: "100 Pontos • Nível Médio",
    difficulty: "médio" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Atos 1:8",
      text: "Mas recebereis a virtude do Espírito Santo, que há de vir sobre vós; e ser-me-eis testemunhas, tanto em Jerusalém como em toda a Judeia e Samaria, e até aos confins da terra."
    },
    questions: [
      {
        id: "q1",
        question: "Qual discípulo foi escolhido em oração para completar o colégio dos doze apóstolos no lugar de Judas Iscariotes?",
        options: ["Barnabé", "Matias", "Silas", "Justo"],
        correctAnswer: 1,
        explanation: "Após orarem ao Senhor que conhece os corações, deitaram sortes e a sorte caiu sobre Matias, que foi contado com os onze apóstolos (Atos 1:24-26).",
        verseRef: "Atos 1:24-26"
      },
      {
        id: "q2",
        question: "Em qual famosa cidade grega o apóstolo Paulo discursou aos filósofos no tribunal do Areópago sobre o 'Deus Desconhecido'?",
        options: ["Corinto", "Éfeso", "Atenas", "Tessalônica"],
        correctAnswer: 2,
        explanation: "Em Atenas, Paulo observou o altar ao 'Deus Não Conhecido' e anunciou o Deus Criador que ressuscitou a Cristo dentre os mortos (Atos 17:22-31).",
        verseRef: "Atos 17:22-31"
      },
      {
        id: "q3",
        question: "Qual evangelista cheio do Espírito Santo desceu a Samaria e depois foi guiado a batizar um oficial etíope no caminho deserto de Gaza?",
        options: ["Estêvão", "Filipe", "Timóteo", "Lucas"],
        correctAnswer: 1,
        explanation: "O diácono e evangelista Filipe explicou a profecia de Isaías 53 ao eunuco e o batizou nas águas no deserto (Atos 8:26-38).",
        verseRef: "Atos 8:26-38"
      },
      {
        id: "q4",
        question: "Qual centurião romano em Cesareia, homem piedoso e temente a Deus com toda a sua casa, recebeu a visita do apóstolo Pedro?",
        options: ["Júlio", "Cornélio", "Festo", "Pôncio Pilatos"],
        correctAnswer: 1,
        explanation: "Cornélio foi o primeiro gentio cuja família inteira recebeu o dom do Espírito Santo enquanto Pedro pregava em sua residência (Atos 10:1-44).",
        verseRef: "Atos 10:1-44"
      },
      {
        id: "q5",
        question: "Qual sábio mestre da lei advertiu o Sinédrio judaico: 'se esta obra é de homens, se desfará; mas, se é de Deus, não podereis derrotá-los'?",
        options: ["Caifás", "Gamaliel", "Anás", "Nicodemos"],
        correctAnswer: 1,
        explanation: "O respeitado doutor da lei Gamaliel interveio com discernimento para poupar a vida dos apóstolos em Jerusalém (Atos 5:34-39).",
        verseRef: "Atos 5:34-39"
      }
    ]
  },
  {
    id: "preset_medio_3",
    title: "Quiz Bíblico Nível Médio: Festas Sagradas & O Tabernáculo",
    theme: "Símbolos Bíblicos & Aliança",
    weekLabel: "100 Pontos • Nível Médio",
    difficulty: "médio" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "1 Coríntios 5:7",
      text: "Alvejai o velho fermento, para que sejais uma nova massa, assim como sois sem fermento. Porque Cristo, nossa páscoa, foi sacrificado por nós."
    },
    questions: [
      {
        id: "q1",
        question: "Qual festa solene comemorava a libertação de Israel do Egito pelo sangue do cordeiro aspergido nos umbrais das portas?",
        options: ["Festa dos Tabernáculos", "Páscoa (Pêssach)", "Festa das Trombetas", "Festa de Purim"],
        correctAnswer: 1,
        explanation: "A Páscoa memorial apontava profeticamente para o Cordeiro de Deus imaculado que tira o pecado do mundo (Êxodo 12:11-14).",
        verseRef: "Êxodo 12:11-14"
      },
      {
        id: "q2",
        question: "Celebrada cinquenta dias após as Primícias, em qual festa o Espírito Santo desceu com poder sobre os 120 discípulos reunidos?",
        options: ["Festa dos Tabernáculos", "Dia do Perdão (Yom Kippur)", "Pentecostes (Shavuot)", "Festa das Luzes"],
        correctAnswer: 2,
        explanation: "'Cumprindo-se o dia de Pentecostes, estavam todos reunidos no mesmo lugar... e todos foram cheios do Espírito Santo' (Atos 2:1-4).",
        verseRef: "Atos 2:1-4"
      },
      {
        id: "q3",
        question: "Qual objeto sagrado feito de madeira de acácia e revestido de ouro puro ficava no Santo dos Santos e continha as tábuas da Lei?",
        options: ["O Candelabro de ouro (Menorá)", "A Arca da Aliança", "O Altar do Incenso", "A Bacia de Cobre"],
        correctAnswer: 1,
        explanation: "A Arca continha as tábuas da Lei, a vara de Arão e o vaso com o maná, coberta pelo propiciatório com dois querubins (Hebreus 9:4-5).",
        verseRef: "Hebreus 9:4-5"
      },
      {
        id: "q4",
        question: "Quantos pães da proposição eram colocados perante o Senhor toda semana na Mesa de ouro no Lugar Santo?",
        options: ["7 pães", "10 pães", "12 pães", "24 pães"],
        correctAnswer: 2,
        explanation: "Eram 12 pães dispostos em duas fileiras de seis, representando a comunhão e o sustento contínuo das doze tribos perante o Senhor (Levítico 24:5-6).",
        verseRef: "Levítico 24:5-6"
      },
      {
        id: "q5",
        question: "Em qual único dia solene do ano o Sumo Sacerdote podia entrar além do véu no Santo dos Santos para fazer expiação pelo povo?",
        options: ["Na Páscoa", "No Dia da Expiação (Yom Kippur)", "No primeiro dia de cada mês", "No dia de Pentecostes"],
        correctAnswer: 1,
        explanation: "No Yom Kippur (10º dia do 7º mês), o Sumo Sacerdote entrava com o sangue sacrificial perante o propiciatório (Levítico 16:29-34).",
        verseRef: "Levítico 16:29-34"
      }
    ]
  },
  {
    id: "preset_dificil_1",
    title: "Quiz Bíblico Nível Difícil: Enigmas & Profundezas Bíblicas",
    theme: "Enigmas & Teologia Avançada",
    weekLabel: "100 Pontos • Nível Difícil",
    difficulty: "difícil" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Jeremias 33:3",
      text: "Clama a mim, e responder-te-ei, e anunciar-te-ei coisas grandes e firmes que não sabes."
    },
    questions: [
      {
        id: "q1",
        question: "Qual era o nome do mestre de obras e artífice a quem Deus encheu com o Seu Espírito e sabedoria para confeccionar todo o Tabernáculo e seus utensílios?",
        options: ["Hur", "Aoliabe", "Bezaleel (filho de Uri)", "Jitro"],
        correctAnswer: 2,
        explanation: "Êxodo 31:2-3 declara: 'Eis que chamei por nome a Bezaleel, filho de Uri, da tribo de Judá, e o enchi do Espírito de Deus, de sabedoria e de entendimento'.",
        verseRef: "Êxodo 31:2-3"
      },
      {
        id: "q2",
        question: "Como se chamava o filho de Jonatã que era coxo de ambos os pés, a quem Davi honrou assentando-o à mesa real para sempre?",
        options: ["Isbosete", "Mefibosete (Meribe-Baal)", "Quiliabe", "Adonias"],
        correctAnswer: 1,
        explanation: "Davi exerceu bondade por amor a Jonatã e restituiu todas as terras a Mefibosete, que comia continuamente à mesa do rei em Jerusalém (2 Samuel 9:7-13).",
        verseRef: "2 Samuel 9:7-13"
      },
      {
        id: "q3",
        question: "Qual rei de Judá foi ferido com lepra na testa no momento em que tentou queimar incenso no templo arrogando para si função exclusiva sacerdotal?",
        options: ["Rei Acaz", "Rei Manassés", "Rei Uzias (Azarias)", "Rei Jeorão"],
        correctAnswer: 2,
        explanation: "O rei Uzias ensoberbeceu-se e entrou no templo; repreendido pelos sacerdotes, a lepra brotou na sua testa e ele viveu numa casa isolada até a morte (2 Crônicas 26:16-21).",
        verseRef: "2 Crônicas 26:16-21"
      },
      {
        id: "q4",
        question: "Qual é o único livro em todo o cânon bíblico das Sagradas Escrituras em que a palavra 'Deus' ou 'Senhor' NUNCA aparece expressamente?",
        options: ["Cântico dos Cânticos", "Lamentações de Jeremias", "Livro de Ester", "Livro de Rute"],
        correctAnswer: 2,
        explanation: "No livro de Ester o nome de Deus não aparece diretamente nenhuma vez, porém Sua soberana e invisível providência guia cada desfecho da libertação dos judeus.",
        verseRef: "Livro de Ester"
      },
      {
        id: "q5",
        question: "A qual profeta menor o Senhor ordenou casar-se com uma mulher adúltera chamada Gomer, para ilustrar a aliança misericordiosa de Deus com um povo infiel?",
        options: ["Amós", "Miqueias", "Oseias", "Joel"],
        correctAnswer: 2,
        explanation: "Oseias 1:2 relata a comovente ordem profética que retratou o amor leal e perdoador do Senhor para com Israel.",
        verseRef: "Oseias 1:2"
      }
    ]
  },
  {
    id: "preset_dificil_2",
    title: "Quiz Bíblico Nível Difícil: Cronologia, Números & Curiosidades",
    theme: "Cronologia & Curiosidades",
    weekLabel: "100 Pontos • Nível Difícil",
    difficulty: "difícil" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Salmos 90:12",
      text: "Ensina-nos a contar os nossos dias, de tal maneira que alcancemos corações sábios."
    },
    questions: [
      {
        id: "q1",
        question: "Quantos anos viveu Matusalém, a pessoa mais longeva de toda a história bíblica, falecendo exatamente no ano do dilúvio?",
        options: ["930 anos", "950 anos", "969 anos", "999 anos"],
        correctAnswer: 2,
        explanation: "Gênesis 5:27 registra: 'E foram todos os dias de Matusalém novecentos e sessenta e nove anos, e morreu'.",
        verseRef: "Gênesis 5:27"
      },
      {
        id: "q2",
        question: "O que ocorreu milagrosamente durante a noite com a vara de Arão deixada na Tenda do Testemunho durante a controvérsia do sacerdócio?",
        options: [
          "Transformou-se em ouro puro",
          "Brotou rebentos, floresceu e produziu amêndoas maduras",
          "Queimou sem se consumir",
          "Cresceu até tocar o teto da tenda"
        ],
        correctAnswer: 1,
        explanation: "Números 17:8 relata que a vara de Arão para a casa de Levi brotou, produziu gomos, brotou flores e deu amêndoas maduras.",
        verseRef: "Números 17:8"
      },
      {
        id: "q3",
        question: "Qual juiz de Israel era canhoto e libertou o povo ao esconder um punhal de dois gumes sob as vestes e derrotar o rei Eglom de Moabe?",
        options: ["Otniel", "Eúde (filho de Gera)", "Sangar", "Gideão"],
        correctAnswer: 1,
        explanation: "Juízes 3:15-21 relata que o Senhor levantou a Eúde, filho de Gera, homem canhoto, que com astúcia e coragem derrotou o opressor Eglom.",
        verseRef: "Juízes 3:15-21"
      },
      {
        id: "q4",
        question: "Por quantas moedas de prata o profeta Zacarias profetizou o preço em que o Bom Pastor seria avaliado, exato valor pago a Judas pelo Sinédrio?",
        options: ["20 moedas", "30 moedas de prata", "50 moedas", "100 moedas"],
        correctAnswer: 1,
        explanation: "Zacarias 11:12-13 profetizou: 'Pesaram, pois, por meu salário, trinta moedas de prata... e as arrojei ao oleiro, na casa do Senhor'.",
        verseRef: "Zacarias 11:12-13"
      },
      {
        id: "q5",
        question: "Quantos profetas fiéis do Senhor o copeiro real Obadias escondeu em duas cavernas e sustentou secretamente com pão e água durante a fúria de Jezabel?",
        options: ["50 profetas", "70 profetas", "100 profetas (50 em cada caverna)", "300 profetas"],
        correctAnswer: 2,
        explanation: "1 Reis 18:4 registra: 'Quando Jezabel exterminava os profetas do Senhor, Obadias tomou cem profetas, e os escondeu de cinquenta em cinquenta numa cova'.",
        verseRef: "1 Reis 18:4"
      }
    ]
  },
  {
    id: "preset_dificil_3",
    title: "Quiz Bíblico Nível Difícil: Doutrinas, Epístolas & Profecias",
    theme: "Doutrina & Teologia Profética",
    weekLabel: "100 Pontos • Nível Difícil",
    difficulty: "difícil" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "2 Timóteo 3:16",
      text: "Toda a Escritura é divinamente inspirada, e proveitosa para ensinar, para redarguir, para corrigir, para instruir em justiça."
    },
    questions: [
      {
        id: "q1",
        question: "Quem foi a figura sacerdotal misteriosa do Gênesis, rei de Salém, a quem Abraão pagou o dízimo e que prefigurou o sacerdócio eterno de Cristo?",
        options: ["Aarão", "Melquisedeque", "Moisés", "Sem"],
        correctAnswer: 1,
        explanation: "Hebreus 7:1-3 ensina que Melquisedeque, rei de Salém e sacerdote do Altíssimo, sem princípio de dias nem fim de vida, prefigurou o Filho de Deus.",
        verseRef: "Hebreus 7:1-3"
      },
      {
        id: "q2",
        question: "Quais eram os nomes dos três amigos de Jó que vieram de longe para debater com ele no meio de sua grande dor e perda?",
        options: [
          "Sadraque, Mesaque e Abede-Nego",
          "Elifaz o temanita, Bildade o suíta e Zofar o naamatita",
          "Gersom, Merari e Coate",
          "Balaão, Balaque e Zími"
        ],
        correctAnswer: 1,
        explanation: "Jó 2:11 cita Elifaz, Bildade e Zofar, que combinaram ir condoler-se de Jó e consolá-lo em suas aflições.",
        verseRef: "Jó 2:11"
      },
      {
        id: "q3",
        question: "Em qual ilha do Mar Egeu o apóstolo João foi banido como prisioneiro pelo testemunho de Jesus quando recebeu as visões de Apocalipse?",
        options: ["Ilha de Creta", "Ilha de Chipre", "Ilha de Patmos", "Ilha de Malta"],
        correctAnswer: 2,
        explanation: "'Eu, João... estava na ilha chamada Patmos, por causa da palavra de Deus e pelo testemunho de Jesus Cristo' (Apocalipse 1:9).",
        verseRef: "Apocalipse 1:9"
      },
      {
        id: "q4",
        question: "Qual profeta declarou: 'Ainda que a figueira não floresça... todavia eu me alegrarei no Senhor, exultarei no Deus da minha salvação'?",
        options: ["Malaquias", "Sofonias", "Habacuque", "Ageu"],
        correctAnswer: 2,
        explanation: "Habacuque 3:17-18 é uma das mais sublimes e profundas orações de fé e dependência irrestrita em Deus de toda a Bíblia.",
        verseRef: "Habacuque 3:17-18"
      },
      {
        id: "q5",
        question: "Em Apocalipse capítulo 7, qual é o número registrado dos servos de Deus selados na fronte dentre todas as tribos de Israel?",
        options: ["12.000", "70.000", "144.000 selados (12.000 de cada tribo)", "1.000.000"],
        correctAnswer: 2,
        explanation: "Apocalipse 7:4 declara: 'E ouvi o número dos assinalados, e eram cento e quarenta e quatro mil assinalados, de todas as tribos dos filhos de Israel'.",
        verseRef: "Apocalipse 7:4"
      }
    ]
  },
  {
    id: "preset_dificil_4",
    title: "Quiz Bíblico Nível Difícil: Cidades, Geografia & Contexto Bíblico",
    theme: "Geografia Bíblica & História",
    weekLabel: "100 Pontos • Nível Difícil",
    difficulty: "difícil" as const,
    pointsPerQuestion: 20,
    memoryVerse: {
      reference: "Salmos 125:2",
      text: "Como estão os montes à roda de Jerusalém, assim o Senhor está em volta do seu povo desde agora e para sempre."
    },
    questions: [
      {
        id: "q1",
        question: "Junto a qual fonte histórica e em qual cidade samaritana Jesus assentou-se cansado ao meio-dia e conversou com a mulher samaritana?",
        options: ["Fonte de Siloé em Belém", "Poço de Jacó na cidade de Sicar", "Poço de Bersabeia em Hebrom", "Tanque de Betesda em Jericó"],
        correctAnswer: 1,
        explanation: "João 4:5-6 relata que Jesus chegou a uma cidade de Samaria chamada Sicar, onde estava a fonte histórica de Jacó.",
        verseRef: "João 4:5-6"
      },
      {
        id: "q2",
        question: "Para qual distante cidade marítima ocidental o profeta Jonas tentou fugir num navio a partir do porto de Jope para não ir a Nínive?",
        options: ["Roma", "Társis", "Alexandria", "Tiro"],
        correctAnswer: 1,
        explanation: "Jonas levantou-se para fugir de diante da face do Senhor para Társis e desceu a Jope onde achou um navio (Jonas 1:3).",
        verseRef: "Jonas 1:3"
      },
      {
        id: "q3",
        question: "Qual foi a primeira cidade da Europa continental onde o apóstolo Paulo estabeleceu uma igreja, logo após o chamado do homem macedônio?",
        options: ["Roma", "Atenas", "Filipos (na Macedônia)", "Tessalônica"],
        correctAnswer: 2,
        explanation: "Atos 16:12 registra que Paulo chegou a Filipos, a principal cidade daquela parte da Macedônia e colônia romana.",
        verseRef: "Atos 16:12"
      },
      {
        id: "q4",
        question: "Em qual ribeiro o profeta Elias recebeu ordem do Senhor para se esconder durante a seca e foi alimentado miraculosamente por corvos?",
        options: ["Ribeiro de Cedrom", "Ribeiro de Querite (diante do Jordão)", "Ribeiro de Quisom", "Ribeiro de Besor"],
        correctAnswer: 1,
        explanation: "1 Reis 17:3-6 declara: 'Vai-te daqui... e esconde-te junto ao ribeiro de Querite... e os corvos lhe traziam pão e carne pela manhã e à tarde'.",
        verseRef: "1 Reis 17:3-6"
      },
      {
        id: "q5",
        question: "Junto a qual rio do cativeiro babilônico o profeta Ezequiel estava assentado entre os exilados quando se abriram os céus e ele contemplou visões de Deus?",
        options: ["Rio Eufrates", "Rio Quebar", "Rio Tigre", "Rio Nilo"],
        correctAnswer: 1,
        explanation: "Ezequiel 1:1 registra: 'Estando eu no meio dos cativos, junto ao rio Quebar, se abriram os céus, e eu tive visões de Deus'.",
        verseRef: "Ezequiel 1:1"
      }
    ]
  }
];

export default function BibleQuizPage({ role }: BibleQuizPageProps) {
  const [user] = useAuthState(auth);
  
  // Leadership privileges check
  const isLeaderOrAdmin = useMemo(() => {
    if (!role) return false;
    const r = role.toLowerCase();
    return ['admin', 'pastor', 'pastora', 'leader', 'obreiro', 'presbítero', 'missionário', 'missionária', 'diácono', 'evangelista', 'diaconisa', 'secretária', 'tesoureira', 'mídia social'].includes(r) ||
      user?.email?.toLowerCase() === 'kevinnaranjo1@gmail.com';
  }, [role, user]);

  // Tab State
  const [activeTab, setActiveTab] = useState<'quiz' | 'memorize' | 'ranking' | 'archive'>('quiz');

  // Firestore Collections State
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [userResponses, setUserResponses] = useState<Record<string, QuizResponse>>({});
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loadingQuizzes, setLoadingQuizzes] = useState(true);

  // Active Quiz State (Taking Quiz)
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [quizTimer, setQuizTimer] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [isQuizCompleted, setIsQuizCompleted] = useState(false);
  const [selectedDifficulty, setSelectedDifficulty] = useState<'all' | 'médio' | 'difícil' | 'fácil'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'completed'>('all');
  const [searchGameQuery, setSearchGameQuery] = useState('');
  const [userScoreResult, setUserScoreResult] = useState<{ 
    score: number; 
    total: number; 
    correct: number; 
    isRepeat?: boolean; 
    previousScore?: number;
  } | null>(null);

  // Verse Memorization Practice State
  const [memorizationMaskLevel, setMemorizationMaskLevel] = useState<0 | 25 | 50 | 100>(0);
  const [isVerseRevealed, setIsVerseRevealed] = useState(true);
  const [memorizedThisWeek, setMemorizedThisWeek] = useState(false);
  const [scrambledWords, setScrambledWords] = useState<string[]>([]);
  const [userArrangedWords, setUserArrangedWords] = useState<string[]>([]);
  const [memorizeTabMode, setMemorizeTabMode] = useState<'read' | 'fill' | 'scramble'>('read');

  // Creator Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newQuizTitle, setNewQuizTitle] = useState('');
  const [newQuizTheme, setNewQuizTheme] = useState('');
  const [newQuizWeek, setNewQuizWeek] = useState('Semana Atual');
  const [newMemoryRef, setNewMemoryRef] = useState('');
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newQuestions, setNewQuestions] = useState<Question[]>([
    {
      id: '1',
      question: '',
      options: ['', '', '', ''],
      correctAnswer: 0,
      explanation: '',
      verseRef: ''
    }
  ]);
  const [savingQuiz, setSavingQuiz] = useState(false);
  const [awardedBadge, setAwardedBadge] = useState<BadgeDefinition | null>(null);

  // Fetch Quizzes from Firestore
  useEffect(() => {
    const q = query(collection(db, 'quizzes'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs: Quiz[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Quiz[];

      setQuizzes(docs);
      setLoadingQuizzes(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'quizzes');
      setLoadingQuizzes(false);
    });

    return () => unsubscribe();
  }, []);

  // Fetch User Responses from Firestore
  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, 'quiz_responses'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const respMap: Record<string, QuizResponse> = {};
      snapshot.docs.forEach(d => {
        const data = d.data() as QuizResponse;
        if (data.userId === user.uid) {
          respMap[data.quizId] = { id: d.id, ...data };
        }
      });
      setUserResponses(respMap);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'quiz_responses');
    });

    return () => unsubscribe();
  }, [user]);

  // Fetch Leaderboard from Firestore
  useEffect(() => {
    const q = query(collection(db, 'quiz_leaderboard'), orderBy('totalScore', 'desc'), limit(50));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const entries: LeaderboardEntry[] = snapshot.docs.map(d => ({
        id: d.id,
        ...d.data()
      })) as LeaderboardEntry[];
      setLeaderboard(entries);
    }, (err) => {
      handleFirestoreError(err, OperationType.GET, 'quiz_leaderboard');
    });

    return () => unsubscribe();
  }, []);

  // Determine Current Featured Quiz
  const currentFeaturedQuiz = useMemo(() => {
    if (quizzes.length === 0) return null;
    const active = quizzes.find(q => q.isActive);
    return active || quizzes[0];
  }, [quizzes]);

  // Timer Effect when taking quiz
  useEffect(() => {
    let interval: any = null;
    if (isTimerRunning && !isQuizCompleted) {
      interval = setInterval(() => {
        setQuizTimer(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, isQuizCompleted]);

  // Start Taking A Quiz
  const handleStartQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setCurrentQuestionIndex(0);
    setSelectedAnswers(new Array(quiz.questions.length).fill(-1));
    setIsAnswerSubmitted(false);
    setQuizTimer(0);
    setIsTimerRunning(true);
    setIsQuizCompleted(false);
    setUserScoreResult(null);
  };

  // Select Option for Question
  const handleSelectOption = (optionIndex: number) => {
    if (isAnswerSubmitted) return;
    const updated = [...selectedAnswers];
    updated[currentQuestionIndex] = optionIndex;
    setSelectedAnswers(updated);
  };

  // Submit Answer for current question
  const handleSubmitQuestionAnswer = () => {
    if (selectedAnswers[currentQuestionIndex] === -1) return;
    setIsAnswerSubmitted(true);
  };

  // Advance to Next Question or Complete Quiz
  const handleNextQuestion = async () => {
    if (!activeQuiz) return;

    if (currentQuestionIndex < activeQuiz.questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setIsAnswerSubmitted(false);
    } else {
      // Quiz Finished! Calculate Score
      setIsTimerRunning(false);
      setIsQuizCompleted(true);

      let correctCount = 0;
      activeQuiz.questions.forEach((q, idx) => {
        if (selectedAnswers[idx] === q.correctAnswer) {
          correctCount++;
        }
      });

      const pointsPerQ = activeQuiz.pointsPerQuestion || 10;
      const calculatedScore = correctCount * pointsPerQ;

      // Save to Firestore
      if (user) {
        try {
          const quizId = activeQuiz.id || `quiz_${Date.now()}`;
          const respId = `${quizId}_${user.uid}`;
          const existingRespRef = doc(db, 'quiz_responses', respId);
          const existingRespSnap = await getDoc(existingRespRef);
          
          let isAlreadyCompleted = Boolean(userResponses[quizId]);
          let previousRecordedScore = userResponses[quizId]?.score ?? 0;

          if (existingRespSnap.exists()) {
            isAlreadyCompleted = true;
            const data = existingRespSnap.data() as QuizResponse;
            if (data.score !== undefined) {
              previousRecordedScore = data.score;
            }
          }

          setUserScoreResult({
            score: calculatedScore,
            total: activeQuiz.questions.length,
            correct: correctCount,
            isRepeat: isAlreadyCompleted,
            previousScore: previousRecordedScore
          });

          if (!isAlreadyCompleted) {
            // PRIMEIRA TENTATIVA OFICIAL: Pontua no ranking geral!
            const responseData = {
              quizId: quizId,
              userId: user.uid,
              userName: user.displayName || user.email?.split('@')[0] || 'Membro',
              userPhoto: user.photoURL || '',
              userRole: role || 'membro',
              score: calculatedScore,
              firstAttemptScore: calculatedScore,
              isFirstAttempt: true,
              totalQuestions: activeQuiz.questions.length,
              correctAnswers: correctCount,
              timeTakenSeconds: quizTimer,
              answers: selectedAnswers,
              attemptsCount: 1,
              completedAt: serverTimestamp()
            };

            await setDoc(existingRespRef, responseData, { merge: true });

            // Atualiza Leaderboard SOMENTE na primeira vez
            const leaderboardRef = doc(db, 'quiz_leaderboard', user.uid);
            const lbDoc = await getDoc(leaderboardRef);

            if (lbDoc.exists()) {
              const existingLb = lbDoc.data() as LeaderboardEntry;
              await updateDoc(leaderboardRef, {
                userName: user.displayName || user.email?.split('@')[0] || 'Membro',
                userPhoto: user.photoURL || '',
                userRole: role || 'membro',
                totalScore: (existingLb.totalScore || 0) + calculatedScore,
                quizzesCompleted: (existingLb.quizzesCompleted || 0) + 1,
                totalCorrect: (existingLb.totalCorrect || 0) + correctCount,
                currentStreak: (existingLb.currentStreak || 0) + 1,
                lastQuizCompletedAt: serverTimestamp()
              });
            } else {
              await setDoc(leaderboardRef, {
                userId: user.uid,
                userName: user.displayName || user.email?.split('@')[0] || 'Membro',
                userPhoto: user.photoURL || '',
                userRole: role || 'membro',
                totalScore: calculatedScore,
                quizzesCompleted: 1,
                totalCorrect: correctCount,
                currentStreak: 1,
                lastQuizCompletedAt: serverTimestamp()
              });
            }

            // Concede insígnia de Discipulado por Quiz Concluído
            awardBadgeToMember(user.uid, 'quiz_first_completed', {
              displayName: user.displayName || user.email?.split('@')[0],
              photoURL: user.photoURL || undefined,
              role: role || 'membro'
            }).then((awarded) => {
              if (awarded) setAwardedBadge(awarded);
            }).catch(console.error);
          } else {
            // TENTATIVA REPETIDA (MODO TREINO / PRÁTICA):
            // NÃO adiciona novos pontos ao Leaderboard, prevenindo acúmulo fraudulento de pontos!
            const prevAttempts = existingRespSnap.exists() ? (existingRespSnap.data()?.attemptsCount || 1) : 1;
            await setDoc(existingRespRef, {
              lastPracticeScore: calculatedScore,
              lastPracticeCorrect: correctCount,
              lastPracticeAt: serverTimestamp(),
              attemptsCount: prevAttempts + 1
            }, { merge: true });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'quiz_responses/leaderboard');
        }
      } else {
        setUserScoreResult({
          score: calculatedScore,
          total: activeQuiz.questions.length,
          correct: correctCount,
          isRepeat: false
        });
      }
    }
  };

  // Preset Template Loader for Modal
  const handleLoadPreset = (preset: typeof PRESET_QUIZZES[0]) => {
    setNewQuizTitle(preset.title);
    setNewQuizTheme(preset.theme);
    setNewQuizWeek(preset.weekLabel);
    setNewMemoryRef(preset.memoryVerse.reference);
    setNewMemoryText(preset.memoryVerse.text);
    setNewQuestions(preset.questions);
  };

  // Add empty question in creator modal
  const handleAddQuestionField = () => {
    setNewQuestions(prev => [
      ...prev,
      {
        id: String(Date.now()),
        question: '',
        options: ['', '', '', ''],
        correctAnswer: 0,
        explanation: '',
        verseRef: ''
      }
    ]);
  };

  // Save new Quiz to Firestore
  const handleSaveQuiz = async () => {
    if (!newQuizTitle.trim() || newQuestions.length === 0) return;
    setSavingQuiz(true);

    try {
      const quizPayload = {
        title: newQuizTitle.trim(),
        theme: newQuizTheme.trim() || 'Geral',
        weekLabel: newQuizWeek.trim() || 'Semana Atual',
        sermonDate: new Date().toISOString(),
        memoryVerse: {
          reference: newMemoryRef.trim() || 'Salmos 119:105',
          text: newMemoryText.trim() || 'Lâmpada para os meus pés é tua palavra e luz para o meu caminho.'
        },
        questions: newQuestions,
        pointsPerQuestion: 10,
        isActive: true,
        createdById: user?.uid || 'system',
        createdByName: user?.displayName || 'Liderança',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'quizzes'), quizPayload);

      setIsCreateModalOpen(false);
      setNewQuizTitle('');
      setNewQuizTheme('');
      setNewMemoryRef('');
      setNewMemoryText('');
      setNewQuestions([
        {
          id: '1',
          question: '',
          options: ['', '', '', ''],
          correctAnswer: 0,
          explanation: '',
          verseRef: ''
        }
      ]);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'quizzes');
    } finally {
      setSavingQuiz(false);
    }
  };

  // Setup Scramble Mode for Verse Memorization
  useEffect(() => {
    const verseText = currentFeaturedQuiz?.memoryVerse?.text || PRESET_QUIZZES[0].memoryVerse.text;
    if (verseText) {
      const words = verseText.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").split(/\s+/);
      const shuffled = [...words].sort(() => Math.random() - 0.5);
      setScrambledWords(shuffled);
      setUserArrangedWords([]);
    }
  }, [currentFeaturedQuiz]);

  // Handle word pick in scramble mode
  const handlePickWordScramble = (word: string, index: number) => {
    setUserArrangedWords(prev => [...prev, word]);
    setScrambledWords(prev => prev.filter((_, i) => i !== index));
  };

  // Reset Scramble Mode
  const handleResetScramble = () => {
    const verseText = currentFeaturedQuiz?.memoryVerse?.text || PRESET_QUIZZES[0].memoryVerse.text;
    if (verseText) {
      const words = verseText.replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, "").split(/\s+/);
      const shuffled = [...words].sort(() => Math.random() - 0.5);
      setScrambledWords(shuffled);
      setUserArrangedWords([]);
    }
  };

  // Handle Mark Verse as Memorized (+50 points bonus)
  const handleMarkVerseMemorized = async () => {
    if (!user || memorizedThisWeek) return;
    setMemorizedThisWeek(true);

    try {
      const lbRef = doc(db, 'quiz_leaderboard', user.uid);
      const lbDoc = await getDoc(lbRef);

      if (lbDoc.exists()) {
        const currentData = lbDoc.data() as LeaderboardEntry;
        await updateDoc(lbRef, {
          totalScore: (currentData.totalScore || 0) + 50,
          memorizedVersesCount: (currentData.memorizedVersesCount || 0) + 1
        });
      } else {
        await setDoc(lbRef, {
          userId: user.uid,
          userName: user.displayName || user.email?.split('@')[0] || 'Membro',
          userPhoto: user.photoURL || '',
          userRole: role || 'membro',
          totalScore: 50,
          quizzesCompleted: 0,
          totalCorrect: 0,
          currentStreak: 1,
          memorizedVersesCount: 1,
          lastQuizCompletedAt: serverTimestamp()
        });
      }

      // Concede insígnia de memorização de versículo
      awardBadgeToMember(user.uid, 'quiz_verse_memorized', {
        displayName: user.displayName || user.email?.split('@')[0],
        photoURL: user.photoURL || undefined,
        role: role || 'membro'
      }).then((awarded) => {
        if (awarded) setAwardedBadge(awarded);
      }).catch(console.error);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'quiz_leaderboard/memorize');
    }
  };

  // Helper function to render masked verse
  const renderMaskedVerse = (text: string, maskPercent: number) => {
    if (maskPercent === 0) return text;
    const words = text.split(' ');
    return words.map((w, idx) => {
      // mask deterministic based on index and percent
      const shouldMask = (idx % (100 / maskPercent)) < 1;
      if (shouldMask) {
        return <span key={idx} className="bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded border border-amber-300 mx-0.5">_____</span>;
      }
      return w + ' ';
    });
  };

  // Format seconds to MM:SS
  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainder = secs % 60;
    return `${mins.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20 pt-4 px-3 sm:px-6 max-w-7xl mx-auto">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-church-navy via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-xl mb-6">
        <div className="absolute top-0 right-0 -mr-16 -mt-16 h-64 w-64 rounded-full bg-church-gold/15 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/2 -ml-32 -mb-20 h-48 w-96 rounded-full bg-indigo-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-church-gold/20 border border-church-gold/40 px-3 py-1 text-xs font-black tracking-wider text-amber-300 uppercase mb-3">
              <Brain className="h-4 w-4 text-church-gold animate-pulse" />
              Quiz Bíblico da Semana & Memorização
            </div>
            <h1 className="font-serif text-2xl sm:text-4xl font-black text-white leading-tight">
              Aprenda, Memorize & Desafie sua Fé!
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Perguntas interativas semanais sobre as pregações e a Bíblia Sagrada. Ganhe pontos, suba no ranking da congregação e guarde a Palavra no coração.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {isLeaderOrAdmin && (
              <button
                onClick={() => setIsCreateModalOpen(true)}
                className="flex items-center gap-2 rounded-xl bg-church-gold hover:bg-amber-400 text-church-navy font-bold px-4 py-2.5 text-xs sm:text-sm transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Criar / Gerenciar Quiz
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-8 flex flex-wrap gap-2 border-t border-white/10 pt-4">
          <button
            onClick={() => { setActiveTab('quiz'); setActiveQuiz(null); }}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'quiz'
                ? 'bg-white text-church-navy shadow-md'
                : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            <Sparkles className="h-4 w-4 text-church-gold" />
            Quiz da Semana
          </button>

          <button
            onClick={() => setActiveTab('memorize')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'memorize'
                ? 'bg-white text-church-navy shadow-md'
                : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            <BookOpen className="h-4 w-4 text-indigo-400" />
            Versículo da Semana
          </button>

          <button
            onClick={() => setActiveTab('ranking')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'ranking'
                ? 'bg-white text-church-navy shadow-md'
                : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            <Trophy className="h-4 w-4 text-amber-400" />
            Ranking da Igreja
          </button>

          <button
            onClick={() => setActiveTab('archive')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'archive'
                ? 'bg-white text-church-navy shadow-md'
                : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            <Layers className="h-4 w-4 text-blue-400" />
            Jogos Bíblicos & Arquivo
          </button>
        </div>
      </div>

      {/* Main Content Areas */}
      {/* TAB 1: QUIZ DA SEMANA */}
      {activeTab === 'quiz' && (
        <div>
          {!activeQuiz ? (
            /* Quiz Selection / Highlight Card */
            <div>
              {currentFeaturedQuiz ? (
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 mb-8">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full w-fit mb-3">
                        <Flame className="h-4 w-4 text-amber-500 fill-amber-500" />
                        {currentFeaturedQuiz.weekLabel} • {currentFeaturedQuiz.theme}
                      </div>

                      <h2 className="font-serif text-2xl sm:text-3xl font-black text-church-navy">
                        {currentFeaturedQuiz.title}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 mt-2 flex items-center gap-4">
                        <span className="flex items-center gap-1 font-semibold text-slate-700">
                          <HelpCircle className="h-4 w-4 text-church-navy" />
                          {currentFeaturedQuiz.questions.length} Perguntas
                        </span>
                        <span className="flex items-center gap-1 font-semibold text-emerald-600">
                          <Award className="h-4 w-4 text-emerald-500" />
                          Até {currentFeaturedQuiz.questions.length * (currentFeaturedQuiz.pointsPerQuestion || 10)} Pontos
                        </span>
                      </p>

                      {userResponses[currentFeaturedQuiz.id] && (
                        <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-bold text-emerald-900">Você já completou este Quiz Oficialmente!</p>
                            <p className="text-[11px] text-emerald-700 mt-0.5">
                              Sua pontuação oficial: <span className="font-black">{userResponses[currentFeaturedQuiz.id].score} pontos</span> ({userResponses[currentFeaturedQuiz.id].correctAnswers} acertos de {userResponses[currentFeaturedQuiz.id].totalQuestions}). Pontos já garantidos no Ranking da Igreja!
                            </p>
                            <p className="text-[10px] text-slate-500 mt-1 flex items-center gap-1 font-medium">
                              <Info className="h-3 w-3 text-slate-400" />
                              Você pode refazer para praticar e memorizar a Palavra (Modo Treino sem acúmulo repetido de pontos).
                            </p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="w-full md:w-auto flex flex-col gap-2">
                      <button
                        onClick={() => handleStartQuiz(currentFeaturedQuiz)}
                        className={`w-full md:w-auto flex items-center justify-center gap-2 rounded-2xl font-bold px-8 py-4 text-sm shadow-lg active:scale-95 transition-all cursor-pointer ${
                          userResponses[currentFeaturedQuiz.id]
                            ? 'bg-slate-800 hover:bg-slate-900 text-white shadow-slate-900/20'
                            : 'bg-gradient-to-r from-church-navy to-indigo-900 hover:from-slate-900 hover:to-indigo-950 text-white shadow-indigo-950/20'
                        }`}
                      >
                        {userResponses[currentFeaturedQuiz.id] ? (
                          <>
                            <RotateCcw className="h-4 w-4 text-amber-300" />
                            <span>Praticar Novamente (Modo Treino)</span>
                          </>
                        ) : (
                          <>
                            <Play className="h-5 w-5 fill-white" />
                            <span>Iniciar Quiz da Semana</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Fallback Default Preset if no quiz created yet */
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200 mb-8 text-center">
                  <Brain className="h-12 w-12 text-church-gold mx-auto mb-3" />
                  <h3 className="font-serif text-xl font-bold text-church-navy">Quiz Demonstrativo Pronto</h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-6">
                    Ainda não há um quiz semanal customizado cadastrado pela liderança, mas você pode jogar nosso Quiz de Treino sobre a Palavra!
                  </p>
                  <button
                    onClick={() => handleStartQuiz(PRESET_QUIZZES[0] as Quiz)}
                    className="inline-flex items-center gap-2 rounded-2xl bg-church-navy text-white font-bold px-6 py-3 text-sm shadow-md cursor-pointer hover:bg-slate-800"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Iniciar Quiz de Treino
                  </button>
                </div>
              )}

              {/* Instructions & Features Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 font-bold">
                    1
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Responda Semanalmente</h4>
                    <p className="text-xs text-slate-500 mt-1">3 a 5 perguntas rápidas formuladas a partir dos sermões de domingo e lições bíblicas.</p>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 font-bold">
                    2
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Acumule Pontos no Ranking</h4>
                    <p className="text-xs text-slate-500 mt-1">Sua agilidade e precisão geram pontos e mantêm sua sequência semanal ativa.</p>
                  </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 font-bold">
                    3
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Aprenda com Explicações</h4>
                    <p className="text-xs text-slate-500 mt-1">Cada resposta traz a explicação bíblica acompanhada do texto e versículo chave.</p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ACTIVE QUIZ TAKER COMPONENT */
            <div className="max-w-3xl mx-auto">
              {!isQuizCompleted ? (
                <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-lg border border-slate-200">
                  {/* Top Bar info */}
                  <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4 mb-6">
                    <button
                      onClick={() => setActiveQuiz(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                    >
                      ← Sair do Quiz
                    </button>

                    <div className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-full">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTime(quizTimer)}
                      </span>

                      <span className="text-xs font-black text-church-navy bg-slate-100 px-3 py-1 rounded-full">
                        Questão {currentQuestionIndex + 1} de {activeQuiz.questions.length}
                      </span>
                    </div>
                  </div>

                  {/* Question Progress Bar */}
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden mb-6">
                    <div 
                      className="bg-church-gold h-full transition-all duration-300"
                      style={{ width: `${((currentQuestionIndex + 1) / activeQuiz.questions.length) * 100}%` }}
                    />
                  </div>

                  {/* Question Title */}
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-church-navy mb-6">
                    {activeQuiz.questions[currentQuestionIndex].question}
                  </h3>

                  {/* Options List */}
                  <div className="space-y-3 mb-6">
                    {activeQuiz.questions[currentQuestionIndex].options.map((optionText, optIdx) => {
                      const isSelected = selectedAnswers[currentQuestionIndex] === optIdx;
                      const isCorrect = activeQuiz.questions[currentQuestionIndex].correctAnswer === optIdx;

                      let btnStyle = "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800";
                      if (isAnswerSubmitted) {
                        if (isCorrect) {
                          btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-bold";
                        } else if (isSelected && !isCorrect) {
                          btnStyle = "border-rose-500 bg-rose-50 text-rose-900 font-bold";
                        } else {
                          btnStyle = "border-slate-200 bg-slate-50 text-slate-400 opacity-60";
                        }
                      } else if (isSelected) {
                        btnStyle = "border-church-navy bg-indigo-50/50 text-church-navy font-bold ring-2 ring-church-navy/20";
                      }

                      return (
                        <button
                          key={optIdx}
                          disabled={isAnswerSubmitted}
                          onClick={() => handleSelectOption(optIdx)}
                          className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 text-xs sm:text-sm cursor-pointer ${btnStyle}`}
                        >
                          <span className="flex items-center gap-3">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white border border-slate-300 font-bold text-slate-700 text-xs shadow-xs">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            {optionText}
                          </span>

                          {isAnswerSubmitted && isCorrect && (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                          )}
                          {isAnswerSubmitted && isSelected && !isCorrect && (
                            <XCircle className="h-5 w-5 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Explanation Box after Answer Submission */}
                  {isAnswerSubmitted && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 mb-6 text-xs sm:text-sm"
                    >
                      <p className="font-bold flex items-center gap-2 text-amber-800">
                        <BookOpen className="h-4 w-4" />
                        Explicação Bíblica ({activeQuiz.questions[currentQuestionIndex].verseRef || 'Referência'})
                      </p>
                      <p className="mt-1 leading-relaxed text-amber-900/90">
                        {activeQuiz.questions[currentQuestionIndex].explanation}
                      </p>
                    </motion.div>
                  )}

                  {/* Bottom Action Controls */}
                  <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                    {!isAnswerSubmitted ? (
                      <button
                        onClick={handleSubmitQuestionAnswer}
                        disabled={selectedAnswers[currentQuestionIndex] === -1}
                        className="ml-auto flex items-center gap-2 rounded-2xl bg-church-navy hover:bg-slate-800 disabled:opacity-40 text-white font-bold px-6 py-3 text-xs sm:text-sm transition-all cursor-pointer shadow-md"
                      >
                        Confirmar Resposta
                      </button>
                    ) : (
                      <button
                        onClick={handleNextQuestion}
                        className="ml-auto flex items-center gap-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 text-xs sm:text-sm transition-all cursor-pointer shadow-md"
                      >
                        {currentQuestionIndex < activeQuiz.questions.length - 1 ? (
                          <>Próxima Questão <ArrowRight className="h-4 w-4" /></>
                        ) : (
                          <>Finalizar Quiz <Trophy className="h-4 w-4 text-amber-300" /></>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                /* QUIZ RESULT CELEBRATION SUMMARY */
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="bg-white rounded-3xl p-8 shadow-xl border border-slate-200 text-center"
                >
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-100 text-amber-600 mx-auto mb-4 shadow-inner">
                    <Trophy className="h-10 w-10 text-amber-500" />
                  </div>

                  <h2 className="font-serif text-2xl sm:text-3xl font-black text-church-navy">
                    {userScoreResult?.isRepeat ? 'Quiz Concluído (Modo Treino)!' : 'Parabéns pelo Quiz Concluído!'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">
                    {userScoreResult?.isRepeat 
                      ? 'Você praticou a Palavra e reforçou seu aprendizado bíblico.'
                      : 'Você guardou a Palavra e completou oficialmente o desafio bíblico!'}
                  </p>

                  {userScoreResult?.isRepeat ? (
                    <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-left my-4 max-w-lg mx-auto">
                      <div className="flex items-center gap-2 text-amber-900 font-bold text-xs sm:text-sm">
                        <ShieldAlert className="h-5 w-5 text-amber-600 shrink-0" />
                        <span>Modo de Prática • Pontos Oficiais Já Conquistados</span>
                      </div>
                      <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                        Você já havia completado este quiz anteriormente (com <strong>{userScoreResult.previousScore} pontos registrados</strong>). 
                        Para garantir a justiça e integridade de todos os irmãos no <strong>Ranking da Igreja</strong>, cada quiz gera pontos oficiais no ranking somente na <strong>1ª tentativa</strong>. Parabéns por continuar exercitando as Escrituras!
                      </p>
                    </div>
                  ) : (
                    <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-left my-4 max-w-lg mx-auto">
                      <div className="flex items-center gap-2 text-emerald-900 font-bold text-xs sm:text-sm">
                        <Sparkles className="h-5 w-5 text-emerald-600 shrink-0" />
                        <span>1ª Tentativa Oficial — Pontos Creditados no Ranking!</span>
                      </div>
                      <p className="text-xs text-emerald-800 mt-1">
                        Excelente! <strong>+{userScoreResult?.score} pontos</strong> foram oficialmente adicionados ao seu perfil e ao Ranking Geral da igreja.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-3 my-4 max-w-md mx-auto">
                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">
                        {userScoreResult?.isRepeat ? 'Pontos (Treino)' : 'Pontos Ganhos'}
                      </span>
                      <span className="text-xl font-black text-amber-600">+{userScoreResult?.score || 0}</span>
                      {userScoreResult?.isRepeat && (
                        <span className="block text-[9px] text-slate-400 font-bold">(Já pontuado)</span>
                      )}
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">Acertos</span>
                      <span className="text-xl font-black text-emerald-600">
                        {userScoreResult?.correct} / {userScoreResult?.total}
                      </span>
                    </div>

                    <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">Tempo</span>
                      <span className="text-xl font-black text-indigo-600">{formatTime(quizTimer)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
                    <button
                      onClick={() => setActiveQuiz(null)}
                      className="rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-6 py-3 text-xs sm:text-sm transition-all cursor-pointer"
                    >
                      Voltar ao Painel
                    </button>

                    <button
                      onClick={() => setActiveTab('ranking')}
                      className="rounded-2xl bg-church-navy hover:bg-slate-800 text-white font-bold px-6 py-3 text-xs sm:text-sm transition-all cursor-pointer shadow-md"
                    >
                      Ver Ranking da Igreja
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VERSÍCULO DA SEMANA / MEMORIZAÇÃO */}
      {activeTab === 'memorize' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div>
                <span className="text-xs font-bold text-indigo-600 bg-indigo-50 border border-indigo-200 px-3 py-1 rounded-full uppercase tracking-wider">
                  Memorização Bíblica
                </span>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-church-navy mt-2">
                  Versículo da Semana
                </h2>
              </div>

              <span className="text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1.5 rounded-2xl flex items-center gap-1">
                <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                +50 Pontos Bônus
              </span>
            </div>

            {/* Mode Selectors */}
            <div className="flex gap-2 mb-6 border bg-slate-100 p-1 rounded-2xl">
              <button
                onClick={() => setMemorizeTabMode('read')}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  memorizeTabMode === 'read' ? 'bg-white text-church-navy shadow-xs' : 'text-slate-600'
                }`}
              >
                1. Leitura Nítida
              </button>
              <button
                onClick={() => setMemorizeTabMode('fill')}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  memorizeTabMode === 'fill' ? 'bg-white text-church-navy shadow-xs' : 'text-slate-600'
                }`}
              >
                2. Ocultar Lacunas
              </button>
              <button
                onClick={() => setMemorizeTabMode('scramble')}
                className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                  memorizeTabMode === 'scramble' ? 'bg-white text-church-navy shadow-xs' : 'text-slate-600'
                }`}
              >
                3. Desafio Ordenar
              </button>
            </div>

            {/* Verse Display Card */}
            {memorizeTabMode === 'read' && (
              <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-950 to-church-navy text-white text-center shadow-inner my-4">
                <BookOpen className="h-8 w-8 text-church-gold mx-auto mb-3" />
                <p className="font-serif text-lg sm:text-xl font-bold leading-relaxed italic text-amber-100">
                  "{currentFeaturedQuiz?.memoryVerse?.text || PRESET_QUIZZES[0].memoryVerse.text}"
                </p>
                <span className="block mt-4 text-xs font-bold uppercase tracking-widest text-church-gold">
                  — {currentFeaturedQuiz?.memoryVerse?.reference || PRESET_QUIZZES[0].memoryVerse.reference}
                </span>
              </div>
            )}

            {memorizeTabMode === 'fill' && (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <span className="text-xs font-bold text-slate-500">Nível de Dificuldade:</span>
                  {[25, 50, 100].map((level) => (
                    <button
                      key={level}
                      onClick={() => setMemorizationMaskLevel(level as any)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                        memorizationMaskLevel === level 
                          ? 'bg-church-navy text-white' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {level}% Oculto
                    </button>
                  ))}
                </div>

                <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 text-center my-4 leading-loose text-base font-medium text-slate-800">
                  {renderMaskedVerse(
                    currentFeaturedQuiz?.memoryVerse?.text || PRESET_QUIZZES[0].memoryVerse.text,
                    memorizationMaskLevel
                  )}
                  <div className="mt-4 text-xs font-bold text-church-navy">
                    — {currentFeaturedQuiz?.memoryVerse?.reference || PRESET_QUIZZES[0].memoryVerse.reference}
                  </div>
                </div>
              </div>
            )}

            {memorizeTabMode === 'scramble' && (
              <div className="space-y-4">
                <p className="text-xs text-center text-slate-500">
                  Clique nas palavras na ordem correta para reconstruir o versículo:
                </p>

                {/* User Arranged Words Box */}
                <div className="min-h-24 p-4 rounded-2xl bg-slate-100 border border-slate-200 flex flex-wrap gap-2 items-center">
                  {userArrangedWords.length === 0 ? (
                    <span className="text-xs text-slate-400 italic">As palavras selecionadas aparecerão aqui...</span>
                  ) : (
                    userArrangedWords.map((w, idx) => (
                      <span key={idx} className="bg-church-navy text-white px-3 py-1.5 rounded-xl text-xs font-bold">
                        {w}
                      </span>
                    ))
                  )}
                </div>

                {/* Scrambled Choices */}
                <div className="flex flex-wrap gap-2 justify-center pt-2">
                  {scrambledWords.map((w, idx) => (
                    <button
                      key={idx}
                      onClick={() => handlePickWordScramble(w, idx)}
                      className="bg-white border border-slate-300 hover:border-church-gold hover:bg-amber-50 text-slate-800 font-medium px-3 py-1.5 rounded-xl text-xs cursor-pointer active:scale-95 transition-all shadow-xs"
                    >
                      {w}
                    </button>
                  ))}
                </div>

                <div className="flex justify-center pt-2">
                  <button
                    onClick={handleResetScramble}
                    className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reiniciar Palavras
                  </button>
                </div>
              </div>
            )}

            {/* Action button */}
            <div className="mt-8 text-center border-t border-slate-100 pt-6">
              <button
                onClick={handleMarkVerseMemorized}
                disabled={memorizedThisWeek}
                className={`inline-flex items-center gap-2 rounded-2xl px-8 py-3.5 text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer ${
                  memorizedThisWeek
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white active:scale-95'
                }`}
              >
                <BookmarkCheck className="h-5 w-5" />
                {memorizedThisWeek ? 'Versículo Concluído e Recompensado (+50 pts)' : 'Marcar como Memorizado nesta Semana'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RANKING DA IGREJA */}
      {activeTab === 'ranking' && (
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
            <div className="text-center mb-8">
              <span className="text-xs font-bold text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full uppercase tracking-wider">
                Comunidade e Conhecimento
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-black text-church-navy mt-2">
                Ranking Amigável da Igreja
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto mt-1">
                Conquiste medalhas e pontos participando semanalmente dos testes bíblicos.
              </p>
            </div>

            {/* PODIUM OF CHAMPIONS (Top 3) */}
            {leaderboard.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-8 max-w-lg mx-auto items-end">
                {/* 2nd Place */}
                {leaderboard[1] && (
                  <div className="bg-gradient-to-t from-slate-100 to-white border border-slate-200 rounded-2xl p-3 sm:p-4 text-center shadow-xs">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-200 text-slate-700 font-black text-xs mx-auto mb-2">
                      2º
                    </div>
                    <div className="h-12 w-12 rounded-full bg-slate-200 border-2 border-slate-300 mx-auto overflow-hidden flex items-center justify-center font-bold text-slate-600 text-xs">
                      {leaderboard[1].userPhoto ? (
                        <img src={leaderboard[1].userPhoto} alt="" className="h-full w-full object-cover" />
                      ) : (
                        leaderboard[1].userName?.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="block font-bold text-xs text-slate-800 truncate mt-2">
                      {leaderboard[1].userName}
                    </span>
                    <span className="block text-[10px] font-black text-amber-600">
                      {leaderboard[1].totalScore} pts
                    </span>
                  </div>
                )}

                {/* 1st Place */}
                {leaderboard[0] && (
                  <div className="bg-gradient-to-t from-amber-50 to-white border-2 border-amber-300 rounded-3xl p-4 sm:p-5 text-center shadow-md relative -top-3">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-400 text-slate-900 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-xs">
                      <Medal className="h-3 w-3 fill-slate-900" />
                      Campeão
                    </div>
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-400 text-slate-900 font-black text-sm mx-auto mb-2">
                      1º
                    </div>
                    <div className="h-16 w-16 rounded-full bg-amber-100 border-2 border-amber-400 mx-auto overflow-hidden flex items-center justify-center font-bold text-amber-800 text-sm shadow-xs">
                      {leaderboard[0].userPhoto ? (
                        <img src={leaderboard[0].userPhoto} alt="" className="h-full w-full object-cover" />
                      ) : (
                        leaderboard[0].userName?.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="block font-black text-sm text-church-navy truncate mt-2">
                      {leaderboard[0].userName}
                    </span>
                    <span className="block text-xs font-black text-amber-600">
                      {leaderboard[0].totalScore} pts
                    </span>
                  </div>
                )}

                {/* 3rd Place */}
                {leaderboard[2] && (
                  <div className="bg-gradient-to-t from-amber-900/5 to-white border border-amber-200 rounded-2xl p-3 sm:p-4 text-center shadow-xs">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 text-amber-800 font-black text-xs mx-auto mb-2">
                      3º
                    </div>
                    <div className="h-12 w-12 rounded-full bg-amber-100 border-2 border-amber-300 mx-auto overflow-hidden flex items-center justify-center font-bold text-amber-900 text-xs">
                      {leaderboard[2].userPhoto ? (
                        <img src={leaderboard[2].userPhoto} alt="" className="h-full w-full object-cover" />
                      ) : (
                        leaderboard[2].userName?.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <span className="block font-bold text-xs text-slate-800 truncate mt-2">
                      {leaderboard[2].userName}
                    </span>
                    <span className="block text-[10px] font-black text-amber-600">
                      {leaderboard[2].totalScore} pts
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* FULL LEADERBOARD LIST */}
            <div className="divide-y divide-slate-100">
              {leaderboard.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-xs">
                  Nenhuma pontuação registrada no ranking ainda. Seja o primeiro a responder!
                </div>
              ) : (
                leaderboard.map((item, index) => {
                  const isCurrentUser = item.userId === user?.uid;
                  return (
                    <div
                      key={item.id}
                      className={`p-3.5 rounded-2xl flex items-center justify-between gap-3 transition-all ${
                        isCurrentUser ? 'bg-amber-50/80 border border-amber-200' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl font-black text-xs ${
                          index === 0 ? 'bg-amber-400 text-slate-900' :
                          index === 1 ? 'bg-slate-300 text-slate-800' :
                          index === 2 ? 'bg-amber-200 text-amber-900' :
                          'bg-slate-100 text-slate-600'
                        }`}>
                          {index + 1}º
                        </span>

                        <div className="h-10 w-10 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center font-bold text-slate-600 text-xs">
                          {item.userPhoto ? (
                            <img src={item.userPhoto} alt="" className="h-full w-full object-cover" />
                          ) : (
                            item.userName?.slice(0, 2).toUpperCase()
                          )}
                        </div>

                        <div className="min-w-0">
                          <p className="font-bold text-xs sm:text-sm text-slate-900 truncate flex items-center gap-2">
                            {item.userName}
                            {isCurrentUser && (
                              <span className="text-[10px] bg-church-navy text-white px-2 py-0.5 rounded-full font-bold">
                                Você
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500 flex items-center gap-2">
                            <span>{item.quizzesCompleted || 0} Quizzes</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 text-amber-600 font-medium">
                              <Flame className="h-3 w-3 fill-amber-500 text-amber-500" />
                              {item.currentStreak || 1} semanas
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm sm:text-base font-black text-church-navy">
                          {item.totalScore}
                        </span>
                        <span className="block text-[10px] text-slate-400 uppercase font-bold">pontos</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ARCHIVE & JOGOS BÍBLICOS COM PONTOS */}
      {activeTab === 'archive' && (
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Header Info Card */}
          <div className="bg-gradient-to-r from-church-navy via-slate-900 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
            <div className="absolute -right-8 -bottom-8 opacity-10 pointer-events-none">
              <Trophy className="w-56 h-56" />
            </div>
            <div className="relative z-10 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-400/20 text-amber-300 border border-amber-400/30 mb-3">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Desafios Bíblicos com Pontuação
              </span>
              <h2 className="font-serif text-2xl sm:text-3xl font-black text-white">
                Jogos Bíblicos com Pontos
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Escolha qualquer um dos jogos bíblicos abaixo para testar seu conhecimento das Escrituras. Cada acerto soma de <strong>20 a 25 pontos</strong> diretamente para o seu perfil e para o <strong>Ranking Geral da Igreja</strong>!
              </p>
            </div>
          </div>

          {/* Quizzes Criados pela Liderança (se houver) */}
          {quizzes.length > 0 && (
            <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-serif text-lg sm:text-xl font-bold text-church-navy">
                    Quizzes Semanais da Congregação
                  </h3>
                  <p className="text-xs text-slate-500">
                    Perguntas cadastradas pela liderança da Assembleia de Deus Boas Novas
                  </p>
                </div>
                <span className="text-xs font-bold bg-indigo-50 text-indigo-700 px-3 py-1 rounded-xl">
                  {quizzes.length} disponível(is)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-indigo-300 shadow-xs flex justify-between items-center transition-all">
                    <div>
                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                        {quiz.weekLabel} • {quiz.theme}
                      </span>
                      <h4 className="font-bold text-slate-800 text-sm mt-1">{quiz.title}</h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {quiz.questions.length} perguntas • Até {quiz.questions.length * (quiz.pointsPerQuestion || 10)} pontos
                      </p>
                    </div>

                    <button
                      onClick={() => { setActiveQuiz(quiz); setActiveTab('quiz'); }}
                      className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-church-navy text-white hover:bg-slate-800 text-xs font-bold transition-all cursor-pointer shrink-0 ml-3 shadow-sm active:scale-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-white" />
                      <span>Jogar</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Jogos Bíblicos Temáticos Permanentes */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="font-serif text-lg sm:text-xl font-bold text-church-navy">
                  Biblioteca de Jogos Bíblicos & Enigmas (Bible Games Hub)
                </h3>
                <p className="text-xs text-slate-500">
                  Desafios temáticos completos com níveis <strong>Médio</strong> e <strong>Difícil</strong>, versículos e até 100 pontos oficiais
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-xl">
                  {PRESET_QUIZZES.length} Jogos no Total
                </span>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-200 mb-6 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                {/* Difficulty Filters */}
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-white rounded-xl border border-slate-200 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setSelectedDifficulty('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedDifficulty === 'all'
                        ? 'bg-church-navy text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Todos ({PRESET_QUIZZES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDifficulty('difícil')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedDifficulty === 'difícil'
                        ? 'bg-purple-700 text-white shadow-xs'
                        : 'text-purple-800 hover:bg-purple-50'
                    }`}
                  >
                    ⚡ Nível Difícil ({PRESET_QUIZZES.filter(p => p.difficulty === 'difícil').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDifficulty('médio')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedDifficulty === 'médio'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-amber-800 hover:bg-amber-50'
                    }`}
                  >
                    ⚖️ Nível Médio ({PRESET_QUIZZES.filter(p => (p.difficulty || 'médio') === 'médio').length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDifficulty('fácil')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      selectedDifficulty === 'fácil'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    🌱 Nível Fácil ({PRESET_QUIZZES.filter(p => p.difficulty === 'fácil').length})
                  </button>
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-2xs shrink-0">
                  <button
                    type="button"
                    onClick={() => setFilterStatus('all')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      filterStatus === 'all' ? 'bg-slate-200 text-slate-800' : 'text-slate-500'
                    }`}
                  >
                    Status: Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('pending')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      filterStatus === 'pending' ? 'bg-amber-100 text-amber-900' : 'text-slate-500'
                    }`}
                  >
                    Disponíveis
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('completed')}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                      filterStatus === 'completed' ? 'bg-emerald-100 text-emerald-900' : 'text-slate-500'
                    }`}
                  >
                    Concluídos
                  </button>
                </div>
              </div>

              {/* Search input */}
              <div className="relative">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchGameQuery}
                  onChange={(e) => setSearchGameQuery(e.target.value)}
                  placeholder="Pesquisar por tema, personagem (ex: Golias, Ester, Elias, Paulo, Tabernáculo, Matusalém)..."
                  className="w-full pl-9 pr-4 py-2 text-xs bg-white rounded-xl border border-slate-200 focus:outline-hidden focus:border-church-navy focus:ring-1 focus:ring-church-navy text-slate-800 font-medium"
                />
                {searchGameQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchGameQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
                  >
                    Limpar
                  </button>
                )}
              </div>
            </div>

            {/* Presets List */}
            {(() => {
              const filtered = PRESET_QUIZZES.filter(preset => {
                const diff = preset.difficulty || 'médio';
                if (selectedDifficulty !== 'all' && diff !== selectedDifficulty) return false;

                const isCompleted = Boolean(userResponses[preset.id]);
                if (filterStatus === 'completed' && !isCompleted) return false;
                if (filterStatus === 'pending' && isCompleted) return false;

                if (searchGameQuery.trim()) {
                  const q = searchGameQuery.toLowerCase().trim();
                  const inTitle = preset.title.toLowerCase().includes(q);
                  const inTheme = preset.theme.toLowerCase().includes(q);
                  const inVerse = preset.memoryVerse.reference.toLowerCase().includes(q);
                  if (!inTitle && !inTheme && !inVerse) return false;
                }
                return true;
              });

              if (filtered.length === 0) {
                return (
                  <div className="text-center py-12 bg-slate-50 rounded-2xl border border-dashed border-slate-300">
                    <HelpCircle className="h-10 w-10 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">Nenhum jogo encontrado com os filtros selecionados.</p>
                    <button
                      type="button"
                      onClick={() => { setSelectedDifficulty('all'); setFilterStatus('all'); setSearchGameQuery(''); }}
                      className="mt-3 text-xs text-church-navy font-bold hover:underline cursor-pointer"
                    >
                      Limpar todos os filtros
                    </button>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filtered.map((preset, idx) => {
                    const totalPoints = preset.questions.length * (preset.pointsPerQuestion || 20);
                    const response = userResponses[preset.id];
                    const isCompleted = Boolean(response);

                    return (
                      <div 
                        key={preset.id || idx} 
                        className={`p-5 rounded-3xl border transition-all flex flex-col justify-between ${
                          isCompleted 
                            ? 'border-emerald-200 bg-gradient-to-br from-emerald-50/40 via-white to-slate-50' 
                            : 'border-slate-200 bg-gradient-to-br from-slate-50 to-white hover:border-amber-400 hover:shadow-md'
                        }`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
                                preset.difficulty === 'difícil'
                                  ? 'bg-purple-100 text-purple-900 border-purple-300'
                                  : preset.difficulty === 'fácil'
                                  ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                  : 'bg-amber-100 text-amber-900 border-amber-300'
                              }`}>
                                {preset.difficulty === 'difícil' ? '⚡ Nível Difícil' : preset.difficulty === 'fácil' ? '🌱 Nível Fácil' : '⚖️ Nível Médio'}
                              </span>

                              <span className="text-[10px] font-bold text-church-navy bg-slate-200/70 px-2 py-0.5 rounded-full">
                                {preset.theme}
                              </span>
                            </div>

                            {isCompleted ? (
                              <span className="text-[10px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                Concluído ({response.score} pts)
                              </span>
                            ) : (
                              <span className="text-[10px] font-black text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Award className="h-3 w-3 text-amber-600" />
                                {totalPoints} Pontos
                              </span>
                            )}
                          </div>

                          <h4 className="font-bold text-slate-900 text-sm sm:text-base leading-snug">
                            {preset.title}
                          </h4>
                          <p className="text-xs text-slate-500 mt-1 flex items-center gap-2">
                            <span>{preset.questions.length} perguntas</span>
                            <span>•</span>
                            <span className="text-slate-600 italic">{preset.memoryVerse.reference}</span>
                          </p>

                          {isCompleted && (
                            <p className="text-[11px] text-emerald-700 bg-emerald-50/80 border border-emerald-200/60 rounded-xl px-2.5 py-1 mt-2.5 flex items-center gap-1.5">
                              <Sparkles className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              <span>Pontos no ranking já garantidos. Pratique para exercitar a memória!</span>
                            </p>
                          )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-[11px] text-slate-600 font-medium">
                            {isCompleted ? 'Modo de Treino livre' : `+${preset.pointsPerQuestion} pts por acerto`}
                          </span>

                          <button
                            onClick={() => { setActiveQuiz(preset as Quiz); setActiveTab('quiz'); }}
                            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95 ${
                              isCompleted
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'
                                : 'bg-gradient-to-r from-church-navy to-indigo-900 hover:from-slate-900 hover:to-indigo-950 text-white'
                            }`}
                          >
                            {isCompleted ? (
                              <>
                                <RotateCcw className="h-3.5 w-3.5 text-slate-600" />
                                <span>Praticar Novamente</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3.5 w-3.5 fill-white" />
                                <span>Jogar e Pontuar</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* CREATOR MODAL FOR PASTORS & LEADERS */}
      <AnimatePresence>
        {isCreateModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto my-8"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
                <div>
                  <h3 className="font-serif text-xl font-bold text-church-navy">Criar Quiz Bíblico da Semana</h3>
                  <p className="text-xs text-slate-500">Cadastre perguntas sobre o sermão de domingo ou temas da Bíblia</p>
                </div>
                <button
                  onClick={() => setIsCreateModalOpen(false)}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Preset Quick Load Buttons */}
              <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="block text-xs font-bold text-amber-900 mb-2">⚡ Modelos Sugeridos (Carregar em 1 clique):</span>
                <div className="flex flex-wrap gap-2">
                  {PRESET_QUIZZES.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      className="bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold px-3 py-1.5 rounded-xl text-xs cursor-pointer active:scale-95 transition-all"
                    >
                      {preset.title.slice(0, 30)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Título do Quiz *</label>
                  <input
                    type="text"
                    value={newQuizTitle}
                    onChange={(e) => setNewQuizTitle(e.target.value)}
                    placeholder="Ex: Sermão de Domingo - A Fé que Vence o Medo"
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-hidden focus:border-church-gold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Tema / Categoria</label>
                    <input
                      type="text"
                      value={newQuizTheme}
                      onChange={(e) => setNewQuizTheme(e.target.value)}
                      placeholder="Ex: Mensagem de Domingo"
                      className="w-full p-3 rounded-xl border border-slate-200 text-xs sm:text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Identificador da Semana</label>
                    <input
                      type="text"
                      value={newQuizWeek}
                      onChange={(e) => setNewQuizWeek(e.target.value)}
                      placeholder="Ex: Semana 31 • Agosto"
                      className="w-full p-3 rounded-xl border border-slate-200 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                {/* Memory Verse Box */}
                <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-100 space-y-3">
                  <span className="block text-xs font-bold text-indigo-900">Versículo da Semana para Memorização:</span>
                  <input
                    type="text"
                    value={newMemoryRef}
                    onChange={(e) => setNewMemoryRef(e.target.value)}
                    placeholder="Referência (Ex: Isaías 41:10)"
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                  <textarea
                    value={newMemoryText}
                    onChange={(e) => setNewMemoryText(e.target.value)}
                    placeholder="Texto bíblico completo para os membros memorizarem..."
                    rows={2}
                    className="w-full p-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                </div>

                {/* Questions List Editor */}
                <div className="space-y-4 pt-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">Perguntas ({newQuestions.length})</span>
                    <button
                      type="button"
                      onClick={handleAddQuestionField}
                      className="text-xs text-indigo-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Adicionar Pergunta
                    </button>
                  </div>

                  {newQuestions.map((qItem, qIdx) => (
                    <div key={qIdx} className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-slate-700">Pergunta #{qIdx + 1}</span>
                        {newQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setNewQuestions(prev => prev.filter((_, i) => i !== qIdx))}
                            className="text-xs text-rose-600 hover:underline cursor-pointer"
                          >
                            Remover
                          </button>
                        )}
                      </div>

                      <input
                        type="text"
                        value={qItem.question}
                        onChange={(e) => {
                          const updated = [...newQuestions];
                          updated[qIdx].question = e.target.value;
                          setNewQuestions(updated);
                        }}
                        placeholder="Digite a pergunta aqui..."
                        className="w-full p-2.5 rounded-xl border border-slate-200 text-xs bg-white"
                      />

                      <div className="grid grid-cols-2 gap-2">
                        {qItem.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`correct_${qIdx}`}
                              checked={qItem.correctAnswer === optIdx}
                              onChange={() => {
                                const updated = [...newQuestions];
                                updated[qIdx].correctAnswer = optIdx;
                                setNewQuestions(updated);
                              }}
                              className="accent-church-navy"
                            />
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const updated = [...newQuestions];
                                updated[qIdx].options[optIdx] = e.target.value;
                                setNewQuestions(updated);
                              }}
                              placeholder={`Opção ${String.fromCharCode(65 + optIdx)}`}
                              className="w-full p-2 rounded-lg border border-slate-200 text-xs bg-white"
                            />
                          </div>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={qItem.explanation}
                        onChange={(e) => {
                          const updated = [...newQuestions];
                          updated[qIdx].explanation = e.target.value;
                          setNewQuestions(updated);
                        }}
                        placeholder="Explicação bíblica para quando responderem..."
                        className="w-full p-2 rounded-lg border border-slate-200 text-xs bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-6 mt-6">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuiz}
                  disabled={savingQuiz || !newQuizTitle.trim()}
                  className="px-6 py-2.5 rounded-xl bg-church-navy hover:bg-slate-800 disabled:opacity-50 text-white font-bold text-xs shadow-md cursor-pointer"
                >
                  {savingQuiz ? 'Publicando...' : 'Publicar Quiz da Semana'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Celebração de Conquista */}
      <BadgeCelebrationModal
        badge={awardedBadge}
        onClose={() => setAwardedBadge(null)}
      />
    </div>
  );
}
