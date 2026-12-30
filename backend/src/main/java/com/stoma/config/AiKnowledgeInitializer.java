package com.stoma.config;

import com.stoma.entity.AiKnowledge;
import com.stoma.repo.AiKnowledgeRepo;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import java.time.LocalDateTime;

@Configuration
public class AiKnowledgeInitializer {
    @Bean
    CommandLineRunner initKnowledge(AiKnowledgeRepo repo) {
        return args -> {
            if (repo.count() > 0) return;
            seed(repo, "造口袋多久更换一次", "一件式造口袋一般每 1～2 天更换一次，二件式底盘每 3～5 天更换一次；出现渗漏、底盘发白或皮肤不适时应立即更换。更换时先清洁造口周围皮肤并彻底擦干。", "《中国造口护理指南（2020版）》");
            seed(repo, "造口周围皮肤发红发痒怎么办", "造口周围皮肤出现发红、发痒或破损，多与底盘裁剪不合适、渗漏刺激或过敏有关。应重新测量造口尺寸、底盘裁剪较造口大 1～2mm，使用造口护肤粉或皮肤保护膜；若红肿渗液加重或出现皮疹，请拍照并联系造口治疗师或申请人工咨询。", "《造口周围皮肤并发症护理专家共识》");
            seed(repo, "造口出血怎么处理", "少量渗血常见于更换底盘时摩擦所致，可用无菌纱布轻压 5～10 分钟；如出现持续出血、量大或喷射状出血，属于急症，请立即就医或联系您的医护人员。", "《肠造口并发症护理规范》");
            seed(repo, "造口发黑或发紫是什么原因", "造口黏膜正常应为鲜红或粉红色。若造口发黑、发紫或苍白，可能提示血运障碍，属于急症，请立即就医或联系您的医护人员。", "《肠造口并发症护理规范》");
            seed(repo, "饮食上要注意什么", "术后早期少量多餐，逐步过渡到正常饮食。避免一次进食过多产气食物（豆类、洋葱、碳酸饮料）和易致腹泻食物；回肠造口患者应充分咀嚼、适量饮水，每日饮水 1500～2000ml。出现腹胀或停止排气排便应及时就医。", "《结直肠癌手术加速康复外科指南》");
            seed(repo, "洗澡和运动可以照常吗", "淋浴时可以正常洗澡，造口袋可佩戴或更换时洗澡；避免盆浴和长时间浸泡。可进行散步、太极等轻中度运动，1～3 个月内避免提重物和增加腹压的动作（如仰卧起坐、举重），以防造口旁疝。", "《造口患者康复指导手册》");
            seed(repo, "多久复查一次", "一般术后 2 年内每 3～6 个月复查一次，2～5 年每 6 个月复查一次，5 年后每年复查一次；具体复查时间以主管医生安排为准。造口护理随访时点为出院当天、出院后 7 天、1 个月、3 个月和 6 个月。", "《中国结直肠癌诊疗规范（2023版）》");
            seed(repo, "造口袋总有异味怎么办", "有异味多与造口袋内气体或渗漏有关。可选择带活性炭过滤片的造口袋，及时排放袋内气体和内容物；底盘中心孔裁剪合适、粘贴严密可减少渗漏；如伴恶臭且造口周围有脓性分泌物，请及时联系医护人员。", "《造口护理操作规范》");
            seed(repo, "排便会和以前一样吗", "结肠造口患者多可形成定时排便，回肠造口排出的多为糊状或水样便，量多时需注意补充水分和电解质。可通过规律饮食、观察排便规律逐步适应；若腹泻次数明显增多或出现腹胀、呕吐、停止排气，请及时就医。", "《肠造口患者健康教育指导》");
            seed(repo, "造口做手术后会缩小吗", "术后 6～8 周内造口会因水肿消退而逐渐缩小，需要定期重新测量造口大小并裁剪底盘。一般术后 6～8 周后大小趋于稳定。测量后按实际大小裁剪底盘，避免过大导致渗漏。", "《造口底盘裁剪护理规范》");
            seed(repo, "什么时候可以恢复工作", "术后身体状况恢复良好、造口适应后可逐步恢复工作，一般术后 1～3 个月可恢复到轻体力工作；避免重体力劳动，工作期间注意备带更换用品。具体以主管医生评估为准。", "《造口患者康复指导手册》");
            seed(repo, "造口脱垂或膨出怎么办", "造口脱垂可能因腹压增高引起，应避免提重物、剧烈咳嗽和便秘。出现造口变长、颜色改变或嵌顿时属于急症，请立即就医或联系您的医护人员。", "《肠造口并发症护理规范》");
        };
    }
    private void seed(AiKnowledgeRepo repo, String title, String content, String source) {
        AiKnowledge k = new AiKnowledge(); k.setTitle(title); k.setContent(content); k.setSource(source); k.setStatus("PUBLISHED");
        k.setCreatedAt(LocalDateTime.now()); k.setUpdatedAt(LocalDateTime.now()); repo.save(k);
    }
}
