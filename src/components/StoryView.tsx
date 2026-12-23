import { useTree } from '../TreeContext';
import { RichText } from './RichText';

export function StoryView() {
  const { story } = useTree().tree.data;
  return (
    <section className="page">
      <article className="story">
        <h2>{story.title}</h2>
        <p>{story.intro}</p>
        {story.chapters.map((chapter) => (
          <section key={chapter.title}>
            <h3>{chapter.title}</h3>
            {chapter.when && <p className="when">{chapter.when}</p>}
            {chapter.blocks.map((block, index) => (
              <p key={index} className={block.highlight ? 'highlight' : undefined}><RichText text={block.text} /></p>
            ))}
          </section>
        ))}
      </article>
    </section>
  );
}
