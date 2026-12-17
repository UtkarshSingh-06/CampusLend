import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ItemArt from '../components/ItemArt.jsx';

export default function Home() {
  const { isAuthenticated } = useAuth();

  return (
    <>
      <section className="hero">
        <div>
          <h1>Lend what you own. Borrow what you need.</h1>
          <p>
            Textbooks, calculators, lab goggles, tools, and cameras — share what you rarely use and
            request what you need without buying it new.
          </p>
          <div className="row">
            <Link to="/items" className="btn">
              Discover items
            </Link>
            {!isAuthenticated ? (
              <Link to="/register" className="btn alt">
                Create account
              </Link>
            ) : (
              <Link to="/items/new" className="btn alt">
                List an item
              </Link>
            )}
          </div>
        </div>
        <div className="stack" aria-hidden="true">
          <div className="tile stack-tile">
            <div className="art-wrap art-wrap--stack">
              <ItemArt category="textbook" title="Calculus textbook" />
            </div>
            <div className="body">
              <h3>Calculus textbook</h3>
              <small>Textbook · good</small>
            </div>
          </div>
          <div className="tile stack-tile">
            <div className="art-wrap art-wrap--stack">
              <ItemArt category="electronics" title="TI-84 calculator" />
            </div>
            <div className="body">
              <h3>TI-84 Plus</h3>
              <small>Electronics · good</small>
            </div>
          </div>
          <div className="tile stack-tile">
            <div className="art-wrap art-wrap--stack">
              <ItemArt category="camera" title="DSLR kit" />
            </div>
            <div className="body">
              <h3>Camera kit</h3>
              <small>Camera · fair</small>
            </div>
          </div>
          <span className="stamp">SHARED</span>
        </div>
      </section>

      <section className="steps" aria-labelledby="how-heading">
        <h2 id="how-heading" className="sr-only">
          How CampusLend works
        </h2>
        <article className="step">
          <b>1</b>
          <h3>List or discover</h3>
          <p>Post items with a category and condition, or search what neighbours have shared.</p>
        </article>
        <article className="step">
          <b>2</b>
          <h3>Request &amp; approve</h3>
          <p>One active loan per item — owners approve a single borrower at a time.</p>
        </article>
        <article className="step">
          <b>3</b>
          <h3>Return &amp; review</h3>
          <p>Confirm handover and return, then leave a rating when the loan is complete.</p>
        </article>
      </section>

      <section className="cta">
        <div>
          <h2>Ready to try it on your campus?</h2>
          <p className="cta-lede">Open Requests to track loans, or jump into Discover.</p>
        </div>
        <div className="row">
          <Link to="/items" className="btn">
            Discover items
          </Link>
          <Link to={isAuthenticated ? '/loans' : '/login'} className="btn alt">
            View requests
          </Link>
        </div>
      </section>
    </>
  );
}