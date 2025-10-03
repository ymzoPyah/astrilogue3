import { CharacterRelationship } from './types';

export const CHARACTER_RELATIONSHIPS: CharacterRelationship[] = [
    // Ymzo
    { from: 'ymzo', to: 'kiox', type: 'complex', description: 'Old friendship in friction. Ymzo represents order within chaos, while Kiox champions chaos within order.' },
    { from: 'ymzo', to: 'shiznit', type: 'mentor', description: 'Ymzo is a cautious mentor to the silent Shiz, having helped conjure him from an anomaly and bind the unraveler entity, Nit.' },
    { from: 'ymzo', to: 'edara', type: 'love', description: 'Ymzo and Edara were lovers, a passionate clash of balance and fire. Her mysterious disappearance is the source of his enduring grief.' },
    { from: 'ymzo', to: 'sinira', type: 'rival', description: 'Once connected through family, Ymzo and Sinira are now rivals, representing starkly different approaches to power and morality.' },
    { from: 'ymzo', to: 'vytal', type: 'rival', description: 'Ymzo stands in direct philosophical opposition to VytaL\'s doctrine of mechanized transcendence, advocating for arcane balance against corporate control.' },
    { from: 'ymzo', to: 'nymira', type: 'ally', description: 'Ymzo and Nymira are allies. Nymira\'s living, natural harmony provides a stable foundation for Ymzo\'s arcane wards in the Spire.' },
    
    // Kiox
    { from: 'kiox', to: 'exactor', type: 'creator', description: 'eXact0r is a necro-mechanical enforcer created by Kiox as a tool of precise, terrifying chaos.' },
    { from: 'kiox', to: 'lutz', type: 'creator', description: 'Lutz is Kiox\'s reanimated servant. A tragic and fractured being, Lutz is bound to Kiox by a mix of loyalty, fear, and necromantic magic.' },
    
    // Sinira, Fyxius, Elsa (The Family)
    { from: 'sinira', to: 'fyxius', type: 'complex', description: 'Sinira was once married to Dr. Fyxius (then Jeff Fixius). Their relationship is now a fractured mess of betrayal, abandonment, and shared tragedy.' },
    { from: 'sinira', to: 'elsa', type: 'family', description: 'Sinira is the mother of Elsa (Samantha Fixius), whom she abandoned as a child. This act haunts them both.' },
    { from: 'fyxius', to: 'elsa', type: 'family', description: 'Dr. Fyxius is the father of Elsa (Samantha Fixius). His obsessive and destructive attempts to "save" or "rewrite" her are central to their tragic dynamic.' },
    
    // The Catalysts
    { from: 'elsa', to: 'tyler', type: 'complex', description: 'Elsa (as Vircy) and Tyler shared a complicated relationship involving love, manipulation, betrayal, and sacrifice, leaving a deep mark on both.' },
    { from: 'lucive', to: 'tyler', type: 'mentor', description: 'As the only female IVolved+ prototype, Lucive sees a kindred spirit in Tyler, another anomaly. She acts as a mentor, testing and guiding him.' },

    // Corporate & Cultural
    { from: 'vytal', to: 'luna', type: 'control', description: 'Luna Æther is VytaL\'s perfect cultural tool, a pop icon whose art and influence are meticulously engineered to serve VyCorp\'s agenda.' },
    { from: 'vytal', to: 'nero', type: 'antagonist', description: 'VytaL personally "terminated" Nero\'s contract as JexT, viewing his rebellion as a system flaw. Nero now stands as a chaotic, rogue element against VyCorp.' },
    { from: 'vytal', to: 'diesel', type: 'control', description: 'Diesel is a loyal enforcer for VytaL, a living instrument of resonance and control sculpted by VyCorp.' },
    { from: 'vytal', to: 'brat', type: 'control', description: 'Brat (Sunwright) is a corporate enforcer bound to VyCorp by necessity after they offered her freedom in exchange for loyalty.' },
    { from: 'vytal', to: 'visquid', type: 'control', description: 'Visquid is an unorthodox enforcer loyal to VytaL, an anomaly weaponized to enforce order through dissonance.' },
    { from: 'vytal', to: 'exactor', type: 'complex', description: 'VytaL views eXact0r as a useful, if grotesque, tool for contracted enforcement, representing a chaotic alternative to corporate precision.' },
    { from: 'luna', to: 'nero', type: 'complex', description: 'Once inseparable duet partners, Luna and Nero now represent two sides of the same coin: the polished corporate idol and the rebellious fallen star.' },
    { from: 'diesel', to: 'brat', type: 'ally', description: 'As fellow Vectorizers for VyCorp, Diesel and Brat share a sense of field camaraderie and professional respect.' },

    // Spire Mechanica
    { from: 'paus', to: 'itz', type: 'rival', description: 'P.A.U.S. (resilience) and I.T.Z. (precision) are rival sentinels of the Spire, their differing methodologies creating a constant professional tension.' },
];