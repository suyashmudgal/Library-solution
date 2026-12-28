import { Zap, BookOpen, GraduationCap, Orbit, Trophy } from 'lucide-react'

export const presets = [
  ['Gyms', 'Pulse Fitness', 'Gym membership', '#24262c', 'Wave', Zap, 'Aarav Sharma'],
  ['Libraries', 'Balaji Library', 'Library card', '#234df5', 'Orbit', BookOpen, 'Meera Kapoor'],
  ['Coaching', 'Nova Learning', 'Student card', '#c4b5ff', 'Ribbon', GraduationCap, 'Riya Verma'],
  ['Academies', 'Stride Academy', 'Academy pass', '#ff8050', 'Wave', Trophy, 'Kabir Singh'],
  ['Clubs', 'Orbit Club', 'Club membership', '#78e1bd', 'Orbit', Orbit, 'Anika Patel']
].map(([type,brand,plan,color,pattern,Icon,name],i)=>({type,brand,plan,color,pattern,Icon,name,number:'CM  0842'+i}))
