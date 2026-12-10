import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { christmasStory, giftStory } from './blog-posts';

@Component({
  selector: 'app-blog-post-list',
  imports: [RouterLink],
  styles: [`
    :host {
      display: block;
    }

    .post-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: clamp(1rem, 2.5vw, 1.75rem);
    }

    .post-grid li {
      display: flex;
    }

    .post-card {
      display: flex;
      width: 100%;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #eadbcf;
      border-radius: var(--radius-card);
      background: #fffdf9;
      transition: border-color 150ms, box-shadow 150ms;
    }

    .post-card:hover {
      border-color: #b87c8b;
      box-shadow: var(--shadow-card);
    }

    .post-card > img {
      width: 100%;
      height: auto;
      aspect-ratio: 2 / 1;
      object-fit: cover;
    }

    .post-copy {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 0.75rem;
      padding: clamp(1rem, 2.5vw, 1.5rem);
    }

    .post-copy h2,
    .post-copy h3 {
      color: var(--regal-burgundy);
      font-family: 'Giftory Card Serif', Georgia, serif;
      font-weight: 650;
      font-size: clamp(1.3rem, 2.2vw, 1.7rem);
      line-height: 1.3;
      text-wrap: balance;
    }

    .post-copy p {
      color: #68534c;
      font-size: 1rem;
      line-height: 1.6;
    }

    .read-post {
      margin-top: auto;
      color: var(--regal-burgundy);
      font-size: 0.9375rem;
      font-weight: 700;
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }

    a:focus-visible {
      outline: 2px solid var(--regal-burgundy);
      outline-offset: 3px;
    }

    @media (max-width: 600px) {
      .post-grid {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `],
  template: `
    <ul class="post-grid">
      @for (post of posts; track post.slug) {
        <li>
          <a class="post-card" [routerLink]="['/blog', post.slug]" [attr.aria-labelledby]="'post-' + post.slug">
            <img [src]="'/images/blog/' + post.cover" alt="" width="960" height="640" loading="lazy" />
            <div class="post-copy">
              @if (underSectionHeading()) {
                <h3 [id]="'post-' + post.slug">{{ post.title }}</h3>
              } @else {
                <h2 [id]="'post-' + post.slug">{{ post.title }}</h2>
              }
              <p>{{ post.summary }}</p>
              <span class="read-post" aria-hidden="true">Đọc bài viết</span>
            </div>
          </a>
        </li>
      }
    </ul>
  `,
})
export class BlogPostListComponent {
  readonly underSectionHeading = input(false);
  protected readonly posts = [giftStory, christmasStory];
}
