import { Component, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AiChatbotService } from '../../core/services/ai-chatbot.service';
import { christmasStory, giftStory } from './blog-posts';

@Component({
  selector: 'app-blog',
  imports: [RouterLink],
  templateUrl: './blog.component.html',
  styleUrl: './blog.component.css',
})
export class BlogComponent {
  private readonly document = inject(DOCUMENT);
  protected readonly concierge = inject(AiChatbotService);
  protected readonly isChristmas = inject(ActivatedRoute).snapshot.data['christmas'] === true;
  protected readonly story = this.isChristmas
    ? {
        ...christmasStory,
        closingQuestion: 'Bạn muốn gửi quà Giáng sinh cho ai?',
        invitation: 'Nếu bạn đã nghĩ đến một người, hãy chọn món quà từ một thói quen nhỏ hoặc một kỷ niệm hai người cùng nhớ.',
        sections: [
          { id: 'family', label: 'Quà cho gia đình' },
          { id: 'friends', label: 'Quà cho bạn bè và đồng nghiệp' },
          { id: 'card', label: 'Viết thiệp Giáng sinh' },
        ],
      }
    : {
        ...giftStory,
        closingQuestion: 'Bạn đang nghĩ đến ai khi đọc những dòng này?',
        invitation: 'Hãy mang theo một kỷ niệm, một lời nhắn hoặc đơn giản là vài điều bạn biết về người ấy đến Giftory. Câu chuyện của món quà có thể bắt đầu từ đó.',
        sections: [
          { id: 'why-gifts', label: 'Chọn quà theo người nhận' },
          { id: 'giftory-story', label: 'Câu chuyện của Giftory' },
          { id: 'opening-the-gift', label: 'Khi món quà được mở ra' },
        ],
      };

  protected readSection(id: string): void {
    const heading = this.document.getElementById(id);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView();
  }
}
