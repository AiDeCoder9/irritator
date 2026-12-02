import re
GROUPS=['chest','frontDelt','sideDelt','rearDelt','biceps','triceps','forearm','abs','obliques','lats','traps','lowerBack','glutes','quads','hamstrings','calves']
RULES=[
 ('chest',r'pectoralis major'),
 ('frontDelt',r'clavicular part of deltoid'),
 ('sideDelt',r'acromial part of deltoid'),
 ('rearDelt',r'scapular spinal part of deltoid|infraspinatus|teres minor'),
 ('biceps',r'biceps brachii|brachialis|coracobrachialis'),
 ('triceps',r'triceps|anconeus'),
 ('forearm',r'brachioradialis|extensor carpi|flexor carpi|pronator|supinator|palmaris|extensor digit|flexor digit|pollicis longus|extensor indicis'),
 ('abs',r'rectus abdominis|pyramidalis|transversus abdominis|linea alba'),
 ('obliques',r'abdominal oblique|serratus anterior'),
 ('lats',r'latissimus|teres major'),
 ('traps',r'trapezius|rhomboid|levator scapulae'),
 ('lowerBack',r'iliocostalis lumborum|iliocostalis thoracis|longissimus thoracis|spinalis thoracis|multifidus lumborum|quadratus lumborum|serratus posterior inferior'),
 ('glutes',r'gluteus'),
 ('quads',r'rectus femoris|vastus'),
 ('hamstrings',r'semitendinosus|semimembranosus|biceps femoris'),
 ('calves',r'gastrocnemius|soleus|plantaris'),
]
def group_of(name):
    n=re.sub(r'\.[lrg]$','',name).lower()
    for g,rx in RULES:
        if re.search(rx,n): return g
    return None
