import { motion, useScroll, useTransform, useSpring, useInView, AnimatePresence } from "motion/react";
import React from "react";
import { 
  ArrowRight, 
  Github, 
  LineChart, 
  Radar, 
  Network, 
  Globe, 
  Code, 
  Home, 
  LayoutGrid, 
  FlaskConical,
  Activity,
  Shield,
  Zap,
  Menu,
  X,
  ChevronRight,
  Database,
  Cpu,
  Layers
} from "lucide-react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Points, PointMaterial } from "@react-three/drei";
import { useRef, useMemo, useEffect, useState, useCallback } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const SmoothScroll = ({ children }: { children: React.ReactNode }) => {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 0.8,
      touchMultiplier: 2,
      infinite: false,
    });

    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => { lenis.raf(time * 1000); });
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.destroy();
      gsap.ticker.remove((time) => { lenis.raf(time * 1000); });
    };
  }, []);

  return <>{children}</>;
};



const StarField = () => {
  const pointsRef = useRef<THREE.Points>(null!);
  const count = 80;
  
  const positions = useMemo(() => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 5;
    }
    return pos;
  }, []);

  useFrame((state) => {
    const time = state.clock.getElapsedTime();
    pointsRef.current.rotation.y = time * 0.01;
    pointsRef.current.rotation.x = time * 0.005;
  });

  return (
    <Points ref={pointsRef} positions={positions} stride={3}>
      <PointMaterial
        transparent
        color="#ffffff"
        size={0.05}
        sizeAttenuation={true}
        depthWrite={false}
        opacity={0.4}
      />
    </Points>
  );
};

type Agent = {
  id: number;
  type: 'S' | 'I' | 'R';
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  rotation: THREE.Euler;
  rotVelocity: THREE.Euler;
  timer: number;
};

const EpidemicSimulation = ({ onStatsChange }: { onStatsChange: (stats: {S: number, I: number, R: number}) => void }) => {
  const groupRef = useRef<THREE.Group>(null!);
  const arcsGeomRef = useRef<THREE.BufferGeometry>(null!);
  const materialRef = useRef<THREE.MeshStandardMaterial>(null!);
  
  const N = 80;
  const BOUNDS = 10;
  const COLLISION_DIST = 0.35;
  const TRANSMISSION_DIST = 1.0;
  const REPULSION_STRENGTH = 0.01;
  const MAX_SPEED = 0.025;

  const agentsRef = useRef<Agent[]>([]);
  const arcsRef = useRef<{source: THREE.Vector3, target: THREE.Vector3, life: number}[]>([]);

  useEffect(() => {
    agentsRef.current = Array.from({length: N}).map((_, i) => ({
      id: i,
      type: Math.random() < 0.15 ? 'I' : 'S',
      position: new THREE.Vector3(
        (Math.random() - 0.5) * BOUNDS,
        (Math.random() - 0.5) * BOUNDS,
        (Math.random() - 0.5) * BOUNDS
      ),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * MAX_SPEED,
        (Math.random() - 0.5) * MAX_SPEED,
        (Math.random() - 0.5) * MAX_SPEED
      ),
      rotation: new THREE.Euler(Math.random()*Math.PI, Math.random()*Math.PI, Math.random()*Math.PI),
      rotVelocity: new THREE.Euler((Math.random()-0.5)*0.04, (Math.random()-0.5)*0.04, (Math.random()-0.5)*0.04),
      timer: 0
    }));

    const maxArcs = 20;
    const positions = new Float32Array(maxArcs * 6);
    if (arcsGeomRef.current) {
      arcsGeomRef.current.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      arcsGeomRef.current.setDrawRange(0, 0);
    }
  }, []);

  const lastStatsTime = useRef(0);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const agents = agentsRef.current;
    if (agents.length === 0) return;

    let sCount = 0;
    let iCount = 0;
    let rCount = 0;

    if (materialRef.current) {
      materialRef.current.emissiveIntensity = 0.8 + Math.sin(state.clock.elapsedTime * 6) * 0.5;
    }

    for (let i = 0; i < N; i++) {
      let A = agents[i];
      if (A.type === 'S') sCount++;
      else if (A.type === 'I') iCount++;
      else rCount++;

      for (let j = i + 1; j < N; j++) {
        let B = agents[j];
        let dx = A.position.x - B.position.x;
        let dy = A.position.y - B.position.y;
        let dz = A.position.z - B.position.z;
        
        if (dx > BOUNDS/2) dx -= BOUNDS; else if (dx < -BOUNDS/2) dx += BOUNDS;
        if (dy > BOUNDS/2) dy -= BOUNDS; else if (dy < -BOUNDS/2) dy += BOUNDS;
        if (dz > BOUNDS/2) dz -= BOUNDS; else if (dz < -BOUNDS/2) dz += BOUNDS;
        
        let distSq = dx*dx + dy*dy + dz*dz;
        
        if (distSq < COLLISION_DIST * COLLISION_DIST) {
           let dist = Math.sqrt(distSq) || 0.001;
           let force = (COLLISION_DIST - dist) * REPULSION_STRENGTH;
           A.velocity.x += (dx/dist)*force; A.velocity.y += (dy/dist)*force; A.velocity.z += (dz/dist)*force;
           B.velocity.x -= (dx/dist)*force; B.velocity.y -= (dy/dist)*force; B.velocity.z -= (dz/dist)*force;
        }
        
        if ((A.type === 'I' && B.type === 'S') || (A.type === 'S' && B.type === 'I')) {
          if (distSq < TRANSMISSION_DIST * TRANSMISSION_DIST) {
             if (Math.random() < 0.005) {
                let target = A.type === 'S' ? A : B;
                let source = A.type === 'I' ? A : B;
                target.type = 'I';
                target.timer = 0;
                
                if (source.position.distanceToSquared(target.position) < TRANSMISSION_DIST * TRANSMISSION_DIST * 2) {
                   arcsRef.current.push({ source: source.position.clone(), target: target.position.clone(), life: 1.0 });
                }
             }
          }
        }
      }
      
      if (A.type === 'I') {
         A.timer += delta;
         if (A.timer > 15) { 
             A.type = 'R';
         }
      }
      
      let speed = A.velocity.length();
      if (speed > MAX_SPEED) {
          A.velocity.multiplyScalar(MAX_SPEED / speed);
      } else if (speed < MAX_SPEED * 0.3) {
          A.velocity.x += (Math.random() - 0.5) * 0.005;
          A.velocity.y += (Math.random() - 0.5) * 0.005;
          A.velocity.z += (Math.random() - 0.5) * 0.005;
      }
      
      A.position.add(A.velocity);
      
      if (A.position.x > BOUNDS/2) A.position.x -= BOUNDS; else if (A.position.x < -BOUNDS/2) A.position.x += BOUNDS;
      if (A.position.y > BOUNDS/2) A.position.y -= BOUNDS; else if (A.position.y < -BOUNDS/2) A.position.y += BOUNDS;
      if (A.position.z > BOUNDS/2) A.position.z -= BOUNDS; else if (A.position.z < -BOUNDS/2) A.position.z += BOUNDS;
      
      A.rotation.x += A.rotVelocity.x;
      A.rotation.y += A.rotVelocity.y;
      A.rotation.z += A.rotVelocity.z;

      const meshGroup = groupRef.current.children[i];
      if (meshGroup) {
        meshGroup.position.copy(A.position);
        meshGroup.rotation.copy(A.rotation);
        
        meshGroup.children[0].visible = A.type === 'S';
        meshGroup.children[1].visible = A.type === 'I';
        meshGroup.children[2].visible = A.type === 'R';
      }
    }

    let arcIdx = 0;
    const positions = arcsGeomRef.current?.attributes.position.array as Float32Array;
    for (let i = arcsRef.current.length - 1; i >= 0; i--) {
       let arc = arcsRef.current[i];
       arc.life -= delta * 1.5;
       if (arc.life <= 0) {
          arcsRef.current.splice(i, 1);
          continue;
       }
       if (arcIdx < 20 && positions) {
          positions[arcIdx*6+0] = arc.source.x;
          positions[arcIdx*6+1] = arc.source.y;
          positions[arcIdx*6+2] = arc.source.z;
          positions[arcIdx*6+3] = arc.target.x;
          positions[arcIdx*6+4] = arc.target.y;
          positions[arcIdx*6+5] = arc.target.z;
          arcIdx++;
       }
    }
    if (arcsGeomRef.current) {
       arcsGeomRef.current.attributes.position.needsUpdate = true;
       arcsGeomRef.current.setDrawRange(0, arcIdx * 2);
    }

    if (state.clock.elapsedTime - lastStatsTime.current > 0.5) {
      lastStatsTime.current = state.clock.elapsedTime;
      onStatsChange({ S: sCount, I: iCount, R: rCount });
    }
  });

  return (
    <>
      <group ref={groupRef}>
        {Array.from({length: N}).map((_, i) => (
          <group key={i}>
            {/* S */}
            <mesh visible={false}>
              <sphereGeometry args={[0.08, 16, 16]} />
              <meshStandardMaterial color="#4d9aff" roughness={0.2} metalness={0.1} />
            </mesh>
            {/* I */}
            <group visible={false}>
              <mesh>
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial ref={i === 0 ? materialRef : undefined} color="#ff2a2a" emissive="#ff0000" emissiveIntensity={0.8} roughness={0.4} metalness={0.1} />
              </mesh>
              {Array.from({ length: 6 }).map((_, j) => {
                const phi = Math.acos(-1 + (2 * j) / 6);
                const theta = Math.sqrt(6 * Math.PI) * phi;
                const x = 0.1 * Math.cos(theta) * Math.sin(phi);
                const y = 0.1 * Math.sin(theta) * Math.sin(phi);
                const z = 0.1 * Math.cos(phi);
                return (
                  <mesh key={j} position={[x, y, z]} rotation={[phi, theta, 0]}>
                    <sphereGeometry args={[0.015, 6, 6]} />
                    <meshStandardMaterial color="#ff5555" roughness={0.3} metalness={0.1} />
                  </mesh>
                );
              })}
            </group>
            {/* R */}
            <mesh visible={false}>
              <sphereGeometry args={[0.08, 16, 16]} />
              <meshStandardMaterial color="#33ff77" roughness={0.2} metalness={0.1} />
            </mesh>
          </group>
        ))}
      </group>
      <lineSegments>
        <bufferGeometry ref={arcsGeomRef} />
        <lineBasicMaterial color="#ff7777" transparent opacity={0.6} linewidth={1.5} />
      </lineSegments>
    </>
  );
};
const PathogenScene = () => {
  const [stats, setStats] = useState({ S: 100, I: 20, R: 0 });
  const handleStatsChange = useCallback((newStats: {S: number, I: number, R: number}) => {
    setStats(newStats);
  }, []);

  return (
    <div className="w-full h-full min-h-[400px] relative pointer-events-none lg:scale-90">

      <div 
        className="absolute inset-x-0 inset-y-10 lg:inset-y-0 z-0 opacity-80"
        style={{
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 75%)"
        }}
      >
        <Canvas
          camera={{ position: [0, 0, 10], fov: 50 }}
          dpr={[1, 1.5]}
          gl={{ antialias: false, powerPreference: 'high-performance' }}
          performance={{ min: 0.5 }}
        >
          <ambientLight intensity={0.5} />
          <directionalLight position={[10, 10, 10]} intensity={3} color="#ffffff" />
          <directionalLight position={[-10, -10, -10]} intensity={1.5} color="#ff716c" />
          <pointLight position={[0, 0, 5]} intensity={1.5} color="#15ffd1" />
          <StarField />
          <EpidemicSimulation onStatsChange={handleStatsChange} />
          <OrbitControls 
            enableZoom={false}
            autoRotate
            autoRotateSpeed={0.3}
            enablePan={false}
          />
        </Canvas>
      </div>
    </div>
  );
};

const Navbar = () => {
  const navRef = useRef<HTMLDivElement>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    
    let ctx = gsap.context(() => {
      gsap.fromTo(navRef.current, 
        { y: -100, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.2, ease: "power4.out", delay: 0.3 }
      );

      gsap.fromTo('.nav-item', 
        { y: -20, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.6, stagger: 0.1, ease: "power3.out", delay: 0.8 }
      );
    }, navRef);

    return () => {
      ctx.revert();
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  return (
    <nav 
      ref={navRef} 
      className={`fixed top-0 w-full z-50 transition-all duration-300 flex flex-col ${
        isScrolled 
          ? "bg-[rgba(14,14,14,0.85)] backdrop-blur-2xl border-b border-primary/10 shadow-[0_4px_30px_rgba(0,0,0,0.5)]" 
          : "bg-transparent"
      }`}
    >
      <motion.div
        className="scroll-progress-bar h-[2px] origin-left"
        style={{ scaleX }}
      />
      <div className="flex justify-between items-center px-8 md:px-16 h-20">
        <div className="flex items-center gap-4 nav-item">
          <motion.div 
            whileHover={{ scale: 1.1, rotate: 90 }}
            className="w-10 h-10 primary-gradient rounded-sm flex items-center justify-center cursor-pointer shadow-[0_0_20px_rgba(21,255,209,0.3)]"
          >
            <Activity className="text-[#0a2e24] w-6 h-6" />
          </motion.div>
          <span className="font-mono text-xl font-bold text-[#F0F0F0] tracking-tighter hidden sm:block">EPIDEMIOLOGY AI</span>
        </div>
        
        <div className="hidden md:flex gap-10 items-center">
          {["Features", "Risk Map", "About Us", "Documentation"].map((item) => (
            <a 
              key={item}
              className="nav-item font-headline text-sm tracking-tight text-neutral-400 hover:text-primary transition-all duration-300 relative group" 
              href={`#${item.toLowerCase().replace(" ", "-")}`}
            >
              {item}
              <span className="absolute -bottom-1 left-0 w-0 h-[2px] bg-primary group-hover:w-full transition-all duration-300 shadow-[0_0_8px_rgba(21,255,209,0.5)]" />
            </a>
          ))}
          
          <div className="h-4 w-[1px] bg-outline-variant/30 nav-item"></div>
          
          <div className="flex items-center gap-4 nav-item">
            <a href="#" className="font-headline text-sm font-bold text-neutral-300 hover:text-white transition-colors">
              Login
            </a>
            <motion.button 
              whileHover={{ scale: 1.05, backgroundColor: "rgba(21,255,209,0.1)" }}
              whileTap={{ scale: 0.95 }}
              className="border border-primary/50 text-primary px-5 py-2 rounded-sm font-headline text-sm font-bold tracking-tight hover:border-primary transition-all"
            >
              Sign Up
            </motion.button>
          </div>
        </div>

        <button className="md:hidden text-on-surface">
          <Menu className="w-6 h-6" />
        </button>
      </div>
    </nav>
  );
};

const GlobalBackground = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      <div className="absolute inset-0 opacity-[0.15]" style={{ 
        backgroundImage: "linear-gradient(to right, #15ffd1 1px, transparent 1px), linear-gradient(to bottom, #15ffd1 1px, transparent 1px)", 
        backgroundSize: "80px 80px",
        maskImage: "radial-gradient(circle at center, black, transparent 80%)"
      }}></div>
      
      <div className="absolute inset-0 bg-linear-to-b from-background via-transparent to-background"></div>
    </div>
  );
};

const Hero = () => {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const checkDesktop = () => setIsDesktop(window.innerWidth >= 1024);
    checkDesktop();
    window.addEventListener('resize', checkDesktop);
    return () => window.removeEventListener('resize', checkDesktop);
  }, []);

  return (
    <section className="relative min-h-screen flex items-center justify-center px-8 md:px-20 py-24 lg:py-0 overflow-hidden">
      <div className="w-full max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-16 lg:gap-24 items-center z-10">
        
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
          className="flex flex-col justify-center gap-12 text-center lg:text-left"
        >
          <div className="space-y-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="inline-flex items-center gap-3 px-5 py-2 rounded-full bg-primary/10 border border-primary/20 font-mono text-[10px] tracking-[0.5em] text-primary uppercase w-fit mx-auto lg:mx-0 shadow-[0_0_15px_rgba(21,255,209,0.1)]"
            >
              <Activity className="w-3.5 h-3.5 animate-pulse" />
              Surveillance Protocol v4.0.2
            </motion.div>
            
            <div className="relative">
              <h1 className="text-5xl md:text-7xl lg:text-8xl font-black tracking-tighter leading-[0.9] font-headline">
                <motion.span 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.6 }}
                  className="block text-on-surface"
                >
                  ADVANCED
                </motion.span>
                <div className="overflow-hidden">
                  <motion.span 
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.8, delay: 0.8, ease: [0.33, 1, 0.68, 1] }}
                    className="block text-primary text-glow"
                  >
                    BIOTECH
                  </motion.span>
                </div>
                <motion.span 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 1.0 }}
                  className="block text-on-surface"
                >
                  DEFENSE.
                </motion.span>
              </h1>
              
              <motion.div 
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 1.5, delay: 1.2, ease: "easeInOut" }}
                className="absolute -bottom-4 left-0 h-[2px] bg-linear-to-r from-primary to-transparent opacity-30 hidden lg:block w-full origin-left"
              />
            </div>
            
            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 1, delay: 1.2 }}
              className="text-on-surface-variant text-lg md:text-xl max-w-lg mx-auto lg:mx-0 font-light leading-relaxed"
            >
              Harnessing neural networks to predict, identify, and neutralize biological threats before they emerge.
            </motion.p>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 1.4 }}
            className="flex flex-wrap justify-center lg:justify-start gap-6"
          >
            <button className="h-16 px-10 primary-gradient text-[#0a2e24] font-bold rounded-sm shadow-2xl flex items-center gap-4 group relative overflow-hidden transition-all hover:scale-105">
              <span className="relative z-10">Initialize Dashboard</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-2 transition-transform relative z-10" />
            </button>
            <button className="h-16 px-10 border border-outline-variant/30 text-on-surface font-bold rounded-sm transition-all flex items-center gap-4 hover:scale-105 hover:bg-white/10">
              <Github className="w-5 h-5" />
              Source Protocol
            </button>
          </motion.div>
        </motion.div>
        
        <div className="relative h-[400px] lg:h-[700px] w-full hidden lg:flex items-center justify-center mt-10 lg:mt-0">
          {isDesktop && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.5, ease: "easeOut", delay: 0.5 }}
              className="w-full h-full relative"
            >
              <PathogenScene />

              {/* Decorative elements */}
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] h-[120%] bg-[radial-gradient(circle,rgba(21,255,209,0.05)_0%,transparent_70%)] blur-3xl float-ambient" style={{ animationDelay: '0.2s' }}></div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  );
};

const SectionWrapper = ({ children, id, className }: { children: React.ReactNode, id?: string, className?: string }) => {
  const { scrollYProgress } = useScroll();
  const y = useTransform(scrollYProgress, [0, 1], [0, -50]);

  return (
    <section id={id} className={`relative py-32 px-8 md:px-20 min-h-[70vh] flex items-center justify-center ${className}`}>
      <motion.div 
        initial={{ opacity: 0, y: 50 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-100px" }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="w-full max-w-7xl"
      >
        {children}
      </motion.div>
    </section>
  );
};

const AnimatedCounter = ({ value, suffix = "" }: { value: string, suffix?: string }) => {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  
  const numericValue = parseFloat(value.replace(/[^0-9.]/g, ""));
  const hasDecimal = value.includes(".");
  
  useEffect(() => {
    if (isInView && ref.current) {
      gsap.to(ref.current, {
        innerHTML: numericValue,
        duration: 2.5,
        ease: "power2.out",
        snap: { innerHTML: hasDecimal ? 0.1 : 1 },
        onUpdate: function() {
          if (ref.current) {
            let val = Number(this.targets()[0].innerHTML);
            (ref.current as any).innerHTML = (hasDecimal ? val.toFixed(1) : Math.round(val)) + suffix;
          }
        }
      });
    }
  }, [isInView, numericValue, suffix, hasDecimal]);

  return <span ref={ref}>0{suffix}</span>;
};
const Stats = () => {
  return (
    <SectionWrapper className="bg-transparent border-y border-outline-variant/10">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-12">
        {[
          { label: "Cases Monitored", value: "2.4", suffix: "M+", icon: Activity, color: "primary" },
          { label: "Detection Accuracy", value: "98.7", suffix: "%", icon: Shield, color: "primary" },
          { label: "Countries Tracked", value: "147", suffix: "", icon: Globe, color: "primary" },
        ].map((stat, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, delay: i * 0.2 }}
            className="glass-panel card-shine pulse-glow-border p-8 md:p-12 flex flex-col items-center text-center gap-8 group hover:bg-primary/5 transition-all relative overflow-hidden"
          >
            <div className="absolute inset-0 bg-linear-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
            <div className={`w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform relative z-10 float-ambient`} style={{ animationDelay: `${i * 0.5}s` }}>
              <stat.icon className="w-10 h-10" />
            </div>
            <div className="relative z-10">
              <div className="font-mono text-primary text-5xl md:text-6xl font-black tracking-tighter text-glow mb-2">
                <AnimatedCounter value={stat.value} suffix={stat.suffix} />
              </div>
              <div className="font-body text-[10px] md:text-[12px] uppercase tracking-[0.4em] text-on-surface-variant font-bold">{stat.label}</div>
            </div>
            <div className="absolute bottom-0 left-0 w-full h-1 bg-primary/20 overflow-hidden">
              <motion.div 
                initial={{ x: "-100%" }}
                whileInView={{ x: "0%" }}
                transition={{ duration: 1.5, delay: 0.5 + i * 0.2, ease: "easeInOut" }}
                className="w-full h-full bg-primary"
              />
            </div>
          </motion.div>
        ))}
      </div>
    </SectionWrapper>
  );
};

const Features = () => {
  return (
    <SectionWrapper id="features" className="bg-transparent overflow-hidden">
      <div className="mb-24 space-y-6 text-center md:text-left">
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="inline-block px-4 py-1 rounded-full bg-primary/10 text-primary font-mono text-[10px] uppercase tracking-[0.4em] mb-4"
        >
          Protocol Capabilities
        </motion.div>
        <motion.h2 
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="font-headline text-5xl md:text-7xl font-bold tracking-tighter"
        >
          Advanced Intelligence
        </motion.h2>
        <motion.p 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, delay: 0.4 }}
          className="text-on-surface-variant text-xl max-w-2xl mx-auto md:mx-0 font-light"
        >
          Cutting-edge models designed for global health security.
        </motion.p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        {[
          { 
            title: "Outbreak Prediction", 
            desc: "SEIR and SIR compartmental models augmented with machine learning for high-fidelity spread trajectory forecasting.",
            tag: "14-day Forecast Horizon",
            icon: LineChart
          },
          { 
            title: "Hotspot Detection", 
            desc: "Geospatial clustering via DBSCAN on aggregated case reports identifies emerging epicenters before they go viral.",
            tag: "Real-time Alerts",
            icon: Radar
          },
          { 
            title: "Transmission Modeling", 
            desc: "Graph-based R₀ estimation and contact network analysis to visualize the hidden paths of pathogen movement.",
            tag: "R₀ Estimation",
            icon: Network
          },
          { 
            title: "Genomic Surveillance", 
            desc: "Tracking viral mutations and variant emergence through integrated genomic sequencing data streams.",
            tag: "Variant Tracking",
            icon: FlaskConical
          },
          { 
            title: "Infrastructure Load", 
            desc: "Predictive modeling of healthcare system capacity and resource allocation during surge periods.",
            tag: "Capacity Planning",
            icon: Shield
          },
          { 
            title: "Global Connectivity", 
            desc: "Analyzing international flight patterns and cross-border mobility to predict inter-continental spread.",
            tag: "Cross-border Risk",
            icon: Globe
          }
        ].map((feature, i) => (
          <motion.div 
            key={i}
            initial={{ opacity: 0, y: 50 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-50px" }}
            transition={{ duration: 0.8, delay: i * 0.15 }}
            whileHover={{ y: -10 }}
            className="glass-panel card-shine p-8 md:p-12 group hover:bg-primary/5 transition-all duration-500 cursor-default relative overflow-hidden flex flex-col h-full border-primary/10 hover:border-primary/30 hover:shadow-[0_0_30px_rgba(21,255,209,0.1)]"
          >
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-primary/5 rounded-full blur-3xl group-hover:bg-primary/10 transition-all"></div>
            
            <div className="w-14 h-14 md:w-16 md:h-16 mb-8 md:mb-12 text-primary bg-primary/10 flex items-center justify-center rounded-sm group-hover:scale-110 transition-transform">
              <feature.icon className="w-7 h-7 md:w-8 md:h-8" />
            </div>
            
            <h3 className="font-headline text-xl md:text-2xl font-bold mb-4 md:mb-6 tracking-tight">{feature.title}</h3>
            
            <p className="text-on-surface-variant text-sm md:text-base leading-relaxed mb-8 md:mb-10 flex-grow font-light">
              {feature.desc}
            </p>
            
            <div className={`inline-flex items-center gap-2 md:gap-3 text-primary font-mono text-[8px] md:text-[9px] uppercase tracking-[0.3em]`}>
              <ChevronRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
              {feature.tag}
            </div>
          </motion.div>
        ))}
      </div>
    </SectionWrapper>
  );
};

const DataIntelligence = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start end", "end start"] });
  
  const y1 = useTransform(scrollYProgress, [0, 1], [100, -100]);
  const y2 = useTransform(scrollYProgress, [0, 1], [-50, 50]);

  return (
    <section ref={sectionRef} className="py-32 md:py-48 px-8 md:px-20 bg-transparent border-y border-outline-variant/10 overflow-hidden flex items-center justify-center">
      <div className="max-w-7xl w-full grid grid-cols-1 lg:grid-cols-2 gap-20 lg:gap-32 items-center">
        
        <motion.div style={{ y: y1 }} className="space-y-8 md:space-y-12">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-6">
            <h2 className="font-headline text-4xl md:text-5xl font-bold tracking-tighter">Case Growth<br />Forecasting</h2>
            <div className="flex gap-6 md:gap-8">
              <span className="flex items-center gap-2 md:gap-3 font-mono text-[8px] md:text-[9px] text-on-surface-variant tracking-widest">
                <span className="w-4 md:w-6 h-[1px] bg-primary"></span> ACTUAL
              </span>
              <span className="flex items-center gap-2 md:gap-3 font-mono text-[8px] md:text-[9px] text-on-surface-variant tracking-widest">
                <span className="w-4 md:w-6 h-[1px] border-t border-dashed border-primary"></span> PREDICTED
              </span>
            </div>
          </div>
          
          <div className="glass-panel aspect-video relative p-6 md:p-10 flex items-end gap-2 overflow-hidden rounded-sm border-primary/10">
            <img 
              className="absolute inset-0 w-full h-full object-cover opacity-40 hover:scale-110 transition-transform duration-1000" 
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuBy_70JXfedGmByhIFYA2lBJxELCXDQYkbC3hyybPsSn91evEGTfZ-obNsOr4v1aV-2WOfP6t1l8eTSPZir2swhqGT5OHI0X8c8Oz4W1lvruJ-n9wazHxD607_LEitMD-dY0e9h4eJTJCLchzlSDEhFt4tAHJ-QwBGgLIsP0vxBCfJoUu81KWIDqKFFJzA24sDcDCYTYOWF12SNYG4wwlEq4Kr3LkcdOb5g4vlro8vkkDo-hemBCDIM2RrH_l9acL8OL0K3SX9PVb0" 
              alt="Growth Chart"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-linear-to-t from-background/80 to-transparent"></div>
            
            <div className="relative z-10 flex gap-4">
              <span className="glass-panel px-4 md:px-5 py-1.5 md:py-2 rounded-sm text-[8px] md:text-[9px] text-primary uppercase tracking-[0.4em] font-mono border border-primary/20">Johns Hopkins CSSE Data</span>
            </div>
          </div>
        </motion.div>

        <motion.div style={{ y: y2 }} className="space-y-12 md:space-y-20">
          <div className="space-y-4 md:space-y-6">
            <h2 className="font-headline text-4xl md:text-5xl font-bold tracking-tighter">Mobility Factor Analysis</h2>
            <p className="text-on-surface-variant text-lg md:text-xl font-light">Real-time correlation between population movement and infection velocity.</p>
          </div>
          
          <div className="space-y-8 md:space-y-12">
            {[
              { label: "Retail & Recreation", value: 42, prefix: "-" },
              { label: "Transit Stations", value: 68, prefix: "-" },
              { label: "Workplaces", value: 15, prefix: "-" },
              { label: "Residential", value: 24, prefix: "+" },
            ].map((item, i) => (
              <div key={item.label} className="space-y-4 md:space-y-5">
                <div className="flex justify-between font-mono text-[9px] md:text-[10px] text-on-surface-variant uppercase tracking-[0.3em]">
                  <span>{item.label}</span>
                  <span className="text-primary font-bold">{item.prefix}{item.value}%</span>
                </div>
                <div className="h-1.5 w-full bg-surface-container-highest rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    whileInView={{ width: `${item.value}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.5, delay: i * 0.2, ease: "easeOut" }}
                    className="h-full bg-primary shadow-[0_0_20px_rgba(21,255,209,0.6)]"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-4">
            <span className="glass-panel px-6 md:px-8 py-3 md:py-4 text-[8px] md:text-[9px] text-primary uppercase font-mono tracking-[0.5em] border border-primary/20">Google Mobility Reports</span>
          </div>
        </motion.div>

      </div>
    </section>
  );
};

const RiskMap = () => {
  return (
    <SectionWrapper id="risk-map" className="bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-start">
          
          <div className="lg:col-span-8">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1 }}
              className="relative h-[700px] w-full glass-panel flex flex-col items-center justify-center border-dashed border-primary/20 rounded-sm overflow-hidden"
            >
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#15ffd108_0%,transparent_70%)]"></div>
              
              <div className="z-10 text-center space-y-12">
                <div className="w-40 h-40 mx-auto text-primary opacity-40 relative animate-[spin_40s_linear_infinite]">
                  <Globe className="w-full h-full" />
                  <div className="absolute inset-[-20px] border border-primary/20 rounded-full ring-pulse" />
                  <div className="absolute inset-[-40px] border border-primary/10 rounded-full ring-pulse" style={{ animationDelay: '1s' }} />
                </div>
                
                <div className="space-y-6">
                  <h2 className="font-headline text-6xl font-bold tracking-tighter">Global Risk Map</h2>
                  <p className="text-on-surface-variant text-xl font-light">Live surveillance of emerging viral threats.</p>
                </div>
                
                <div className="flex flex-col items-center gap-8">
                  <div className="flex items-center gap-2">
                    <div className="w-80 h-2 rounded-full bg-linear-to-r from-[#0a3d44] via-[#ffd115] to-[#ff4d4d] shadow-[0_0_30px_rgba(21,255,209,0.2)]"></div>
                  </div>
                  <div className="flex justify-between w-80 font-mono text-[9px] text-on-surface-variant uppercase tracking-[0.4em]">
                    <span>Low Risk</span>
                    <span>Critical</span>
                  </div>
                </div>
              </div>

              <div className="absolute inset-0 opacity-10 pointer-events-none grayscale invert">
                <img 
                  className="w-full h-full object-cover" 
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuBGfkIoHpn1vDW6HJxQy8rzqVUeMrNnGZdqnfz4bpEzbsGIhT4cyUSYc1cNJFvzgX2elBcUD7naLHjJEQmRejXUnAq7jmi5qn7dx-h9AOOeEo3MrheAhPwTf-yUpSJuqcboys-HspcrbNa2RbDNqMhmqWRMNiYMyqDbNZ8RwEw2Jc0cSlgMQamA7LFo_6bkDGu2YMZH5Rki40sxIA6LpL5SxGLeuyUD9jFeax97WMVwqtDK00EDvLBQfCImVwAKe1fjdSxz9TIoTpY" 
                  alt="World Map"
                  referrerPolicy="no-referrer"
                />
              </div>
            </motion.div>
          </div>

          <div className="lg:col-span-4 space-y-10">
            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.2 }}
              className="glass-panel card-shine p-10 rounded-sm border-primary/10"
            >
              <h3 className="font-headline text-2xl font-bold mb-8 flex items-center gap-4 tracking-tight">
                <Activity className="text-primary w-6 h-6" />
                Active Alerts
              </h3>
              <div className="space-y-6">
                {[
                  { location: "Southeast Asia", threat: "H5N1 Variant", level: "High" },
                  { location: "Central Africa", threat: "Mpox Clade I", level: "Critical" },
                  { location: "South America", threat: "Dengue Surge", level: "Medium" },
                ].map((alert, i) => (
                  <motion.div 
                    key={i}
                    whileHover={{ x: 10 }}
                    className="flex justify-between items-center p-5 bg-surface-container rounded-sm border-l-4 border-primary hover:bg-surface-container-high transition-colors"
                  >
                    <div>
                      <div className="text-[9px] font-mono text-primary uppercase tracking-[0.3em] mb-1">{alert.location}</div>
                      <div className="font-bold text-lg tracking-tight">{alert.threat}</div>
                    </div>
                    <div className={`px-3 py-1 rounded-sm text-[9px] font-bold uppercase tracking-widest ${
                      alert.level === 'Critical' ? 'bg-error/20 text-error' : 'bg-primary/20 text-primary'
                    }`}>
                      {alert.level}
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, delay: 0.4 }}
              className="glass-panel card-shine p-10 rounded-sm border-primary/10"
            >
              <h3 className="font-headline text-2xl font-bold mb-8 flex items-center gap-4 tracking-tight">
                <Database className="text-primary w-6 h-6" />
                Data Sources
              </h3>
              <div className="grid grid-cols-2 gap-6">
                {["WHO", "CDC", "GISAID", "ECDC", "UNICEF", "GAVI"].map((source) => (
                  <div key={source} className="p-4 bg-surface-container rounded-sm text-center font-mono text-[9px] tracking-[0.4em] text-on-surface-variant uppercase hover:text-primary hover:bg-primary/5 hover:scale-105 transition-all duration-300 cursor-default">
                    {source}
                  </div>
                ))}
              </div>
            </motion.div>
          </div>

        </div>
      </div>
    </SectionWrapper>
  );
};

const AboutUs = () => {
  const team = [
    {
      id: "ARCHITECT-01",
      role: "Lead Frontend Engineer",
      clearances: ["React.js 19", "GSAP Kinetics", "Three.js Spatial", "Performance Opt"],
      status: "Active"
    },
    {
      id: "NEXUS-02",
      role: "ML Data Scientist",
      clearances: ["SEIR Modeling", "PyTorch Core", "Predictive Arrays", "Anomaly Det"],
      status: "Active"
    },
    {
      id: "GEO-03",
      role: "Epidemiological Analyst",
      clearances: ["Geospatial Plotting", "DBSCAN Clustering", "R₀ Estimation", "Bio-Surveillance"],
      status: "Active"
    },
    {
      id: "SYNTH-04",
      role: "UI/UX Architect",
      clearances: ["Biotech-Noir Aesthetic", "Figma Prototyping", "Micro-Interactions", "Glassmorphism"],
      status: "Active"
    }
  ];

  return (
    <SectionWrapper id="about-us" className="bg-[#050505] border-t border-[#00f2ff]/10">
      <div className="max-w-6xl mx-auto w-full space-y-20">
        
        <div className="text-center md:text-left space-y-6">
          <motion.div 
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-sm border border-[#00f2ff]/30 bg-[#00f2ff]/5 text-[#00f2ff] font-mono text-[10px] uppercase tracking-[0.4em] mb-2"
          >
            <Zap className="w-3.5 h-3.5 animate-pulse" />
            Hackathon Protocol
          </motion.div>
          
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="font-headline text-5xl md:text-6xl font-black tracking-tighter text-[#F0F0F0]"
          >
            The <span className="text-glow text-[#00f2ff]">CodeCure</span> Syndicate.
          </motion.h2>
          
          <motion.p 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-[#8c8c8c] text-lg max-w-2xl font-body font-light leading-relaxed"
          >
            Initialized for the <strong className="text-[#00f2ff] font-medium">IIT BHU Hackathon</strong>. 
            Deployed to solve <strong className="text-white font-medium">Track C: Epidemic Spread Prediction</strong> with 
            neural-grade architecture and real-time biometric surveillance.
          </motion.p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-10">
          {team.map((member, i) => (
            <motion.div
              key={member.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: i * 0.15 }}
              className="relative p-8 md:p-10 rounded-sm bg-[#050505]/60 backdrop-blur-xl border border-[#00f2ff]/20 overflow-hidden group hover:border-[#00f2ff]/50 transition-colors duration-500 shadow-[0_0_20px_rgba(0,242,255,0.03)] hover:shadow-[0_0_30px_rgba(0,242,255,0.1)]"
            >
              <div 
                className="absolute left-0 right-0 h-2 bg-linear-to-b from-transparent via-[#00f2ff]/40 to-transparent blur-xs w-full pointer-events-none z-0"
                style={{ animation: 'scanLoop 4s linear infinite' }}
              />
              
              <div className="relative z-10 flex flex-col h-full gap-8">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-mono text-[#00f2ff] text-xl md:text-2xl font-bold tracking-tight mb-2 flex items-center gap-3">
                      <Layers className="w-5 h-5 opacity-50" />
                      {member.id}
                    </div>
                    <div className="font-headline text-[#E0E0E0] text-sm md:text-base uppercase tracking-widest font-bold">
                      {member.role}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 px-3 py-1 rounded-sm">
                    <div className="w-2 h-2 rounded-full bg-[#ff4d4d] animate-pulse" style={{ boxShadow: "0 0 10px #ff4d4d" }} />
                    <span className="font-mono text-[9px] text-[#ff4d4d] uppercase tracking-[0.3em] font-bold">{member.status}</span>
                  </div>
                </div>

                <div className="space-y-4 flex-grow">
                  <div className="font-mono text-[10px] text-[#666] uppercase tracking-[0.3em] mb-4 border-b border-[#333] pb-2">
                    Security Clearances
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {member.clearances.map(clearance => (
                      <span key={clearance} className="px-3 py-1.5 bg-[#111] border border-[#222] text-[#AAA] font-mono text-[10px] rounded-sm uppercase tracking-widest group-hover:border-[#00f2ff]/30 group-hover:text-[#00f2ff] transition-colors duration-300">
                        {clearance}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </SectionWrapper>
  );
};

const TechRail = () => {
  const techs = [
    "Python 3.10", "FastAPI", "Next.js 14", "PostGIS", 
    "Redis", "Scikit-learn", "PyTorch", "D3.js"
  ];

  return (
    <section className="py-32 overflow-hidden bg-background border-t border-outline-variant/10">
      <div className="animate-infinite-scroll">
        <div className="flex gap-10 shrink-0 px-4">
          {techs.map((tech, i) => (
            <span key={i} className="glass-panel px-10 py-5 font-mono text-sm text-on-surface-variant hover:text-primary transition-all cursor-default hover:scale-110">
              {tech}
            </span>
          ))}
        </div>
        <div className="flex gap-10 shrink-0 px-4">
          {techs.map((tech, i) => (
            <span key={`dup-${i}`} className="glass-panel px-10 py-5 font-mono text-sm text-on-surface-variant hover:text-primary transition-all cursor-default hover:scale-110">
              {tech}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
};

const Footer = () => {
  return (
    <footer className="bg-[#0e0e0e] border-t border-neutral-900 py-32 relative overflow-hidden">
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: "radial-gradient(#00FFD1 1px, transparent 1px)", backgroundSize: "40px 40px" }}></div>
      <div className="relative z-10 max-w-7xl mx-auto px-12 flex flex-col md:flex-row justify-between items-center gap-20">
        <div className="space-y-8 text-center md:text-left">
          <h2 className="font-headline text-5xl font-bold tracking-tight leading-tight">Open-Source<br />Epidemiological<br />Intelligence.</h2>
          <div className="space-y-2">
            <p className="font-mono text-xs text-primary uppercase tracking-[0.3em]">Built for IIT BHU Hackathon Track C</p>
            <p className="text-neutral-500 font-headline text-xs tracking-widest uppercase">© 2024 Epidemiology AI Protocol</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-8">
          <button className="h-16 px-10 primary-gradient text-[#0a2e24] font-bold rounded-sm flex items-center gap-4 group transition-all hover:scale-105 shadow-[0_0_30px_rgba(21,255,209,0.2)]">
            View GitHub Repository
            <Code className="w-6 h-6" />
          </button>
          <button className="h-16 px-10 border border-outline-variant text-neutral-400 font-bold rounded-sm hover:text-white hover:bg-white/5 transition-all text-lg">
            Read the Docs
          </button>
        </div>
      </div>
      <div className="mt-32 max-w-7xl mx-auto px-12 flex justify-between items-center opacity-30">
        <div className="font-mono text-[10px] text-on-surface-variant uppercase tracking-[0.4em]">v2.0.4-LTS</div>
        <div className="flex gap-12">
          <a className="font-mono text-[10px] text-on-surface-variant hover:text-primary transition-colors tracking-widest" href="#">Privacy Protocol</a>
          <a className="font-mono text-[10px] text-on-surface-variant hover:text-primary transition-colors tracking-widest" href="#">Neural Assets</a>
        </div>
      </div>
    </footer>
  );
};

const MobileNav = () => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 w-full h-20 flex justify-around items-center pb-safe bg-background/90 backdrop-blur-xl border-t border-outline-variant/10 shadow-[0_-10px_30px_rgba(0,0,0,0.8)] z-50">
      {[
        { icon: Home, label: "Home", active: true },
        { icon: LayoutGrid, label: "Features" },
        { icon: FlaskConical, label: "Risk Map" },
        { icon: Github, label: "GitHub" },
      ].map((item, i) => (
        <div key={i} className={`relative flex flex-col items-center justify-center gap-1 ${item.active ? 'text-primary' : 'text-neutral-500'}`}>
          <item.icon className="w-6 h-6" />
          <span className="font-headline text-[10px] uppercase tracking-widest">{item.label}</span>
          {item.active && (
            <motion.div layoutId="active" className="absolute bottom-0 w-8 h-1 bg-primary rounded-full" />
          )}
        </div>
      ))}
    </nav>
  );
};

export default function App() {
  return (
    <SmoothScroll>
      <div className="min-h-screen bg-background text-on-surface selection:bg-primary/30 scroll-smooth relative">
        <GlobalBackground />
        <Navbar />
        <main className="relative z-10">
          <Hero />
          <Stats />
          <Features />
          <DataIntelligence />
          <RiskMap />
          <AboutUs />
          <TechRail />
        </main>
        <Footer />
        <MobileNav />
      </div>
    </SmoothScroll>
  );
}
