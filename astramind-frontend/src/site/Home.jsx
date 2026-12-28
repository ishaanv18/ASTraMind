import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'motion/react';
import LiveTree from '../components/LiveTree';
import MorphScene from '../components/MorphScene';
import ToolIndex from '../components/ToolIndex';
import AskDemo from '../components/AskDemo';

const ROOTS = [
  'M600 0C600 60 596 90 600 220', 'M600 20C600 90 480 70 430 200', 'M600 20C600 90 720 70 770 200',
  'M590 40C560 110 350 60 240 150', 'M610 40C640 110 850 60 960 150', 'M470 120C420 160 360 150 330 210', 'M730 120C780 160 840 150 870 210',
];

function Roots() {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 95%', 'end 55%'] });
  const len = useTransform(scrollYProgress, [0, 1], [0.05, 1]);
  return (
    <svg ref={ref} className="roots" viewBox="0 0 1200 220" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
      {ROOTS.map((d, i) => <motion.path key={d} d={d} strokeWidth={i ? (i < 3 ? 6 : 3) : 9} style={{ pathLength: len }} />)}
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>Ask your codebase.</h1>
          <div>
            <p>ASTraMind reads a repository the way a compiler does, remembers what every part means, and answers your questions with the files that prove it.</p>
            <div className="btn-row">
              <Link className="btn" to="/app">Index a repository</Link>
              <Link className="link" to="/how-it-works">See how it works</Link>
            </div>
          </div>
        </div>
        <LiveTree />
      </section>

      <section className="soil">
        <Roots />
        <div className="soil-intro">
          <h2>What happens underground</h2>
          <p>Every line of code already has a tree like that one. ASTraMind grows it for the whole repository, then turns it into something you can question.</p>
        </div>
        <MorphScene />
      </section>

      <section className="band">
        <div className="band-head">
          <h2>Every sentence has a source</h2>
          <p>The model only sees code that was retrieved for your question, and it is told to name the files. Point at a sentence to see where it came from.</p>
        </div>
        <AskDemo />
      </section>

      <section className="band">
        <div className="band-head">
          <h2>Start from the question you have</h2>
          <p>Sixteen tools share one index. You index a repository once and use any of them.</p>
        </div>
        <ToolIndex />
      </section>

      <section className="closing">
        <h2>Bring a repository you have never read.</h2>
        <div className="btn-row">
          <Link className="btn" to="/app">Index a repository</Link>
          <Link className="link" to="/setup">Run it yourself</Link>
        </div>
      </section>
    </>
  );
}
