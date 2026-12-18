$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$culture = [cultureinfo]'zh-CN'
$recognizer = [System.Speech.Recognition.SpeechRecognitionEngine]::new($culture)
try {
    # The lexicon is passed as data. Only entries from the public directory are used.
    $places = @($env:IMN_LEXICON -split '\|' | Where-Object { $_ })
    $named = @($places | ForEach-Object { "去$_"; "带我去$_" })
    $marine = $places -contains '海月展厅'
    if ($marine) {
        $sights = @(
            '水母','蓝色水母','蓝色的水母','粉色水母','粉色的水母','紫色水母','星点水母','蓝色水母缸','粉色水母缸','蓝光水母缸',
            '蝠鲼','鳐鱼','飞毯','海龟','海藻','水草','橙白条纹的小丑鱼','小丑鱼','蝴蝶鱼','鲸鲨','鲨鱼','鲨影隧道','壁画',
            '隧道北口','海底隧道','玻璃隧道','珊瑚','珊瑚花园','银色鱼群','鱼群','银鳞风暴','海月展厅','海藻森林','那幅墙画'
        )
        # Short requests like “去看鲸鲨” can sound like a verb in open
        # dictation. Keep the common whole utterances in the command grammar.
        $named += @($sights | ForEach-Object { "去看$_"; "我想看$_"; "带我去看$_" })
        $places += $sights
        $places += @($sights | ForEach-Object { "看$_"; "看$($_)的地方"; "看过的$_"; "看到的$_" })
        $named += @(
            '海月展厅在哪里','看过哪些水母','我看过哪些展区','带我回蓝色水母缸','刚才看的蓝色水母在哪一层',
            '我刚才看的蓝色水母在哪一层','粉色那个','蓝色那个','粉色的那个','蓝色的那个','紫色的那个',
            '一楼那个','二楼那个','刚才那一缸','观测手册怎么玩','怎么拍照','带我回刚才看蓝色水母的地方'
        )
    }
    if (!$marine) {
        $named += @('有铃铛标志的店','有鲸尾图案的店','有铃铛商标的咖啡店','有鲸尾标志的店','抓娃娃','玩翻牌','玩游戏') |
            ForEach-Object { "去$_"; "带我去$_"; "我想$_" }
    }
    $places += @(
        '有铃铛商标的咖啡店','有铃铛标志的店','有鲸尾标志的店','有鲸尾图案的店','金环喷泉',
        '咖啡店','咖啡馆','咖啡','喝咖啡','喝拿铁','拿铁','奶茶店','奶茶','喝茶','书店','书局','看书','读书',
        '电影院','影城','看电影','影院','唱歌','洗手间','厕所','卫生间','南门','入口','出口',
        '地铁站','电梯','直梯','扶梯','超市','休息区','长椅','喷泉','花园','玻璃桥','买花',
        '折纸飞鸟','有纸鹤的地方','有折纸飞鸟的水池','有飞鸟的水景','有飞鸟的地方','有山水灯柱的地方',
        '金色圆环','金色环形装置','有金色圆环的喷泉','有金色圆环的地方','金环喷泉',
        '蓝色环灯','有蓝色环灯的花园','玻璃连桥','透明的桥','那座透明的桥',
        '火锅店','吃火锅','吃饭','餐厅','吃点东西','买衣服','买鞋','买手表','买面包','面包店',
        '玩具店','数码店','手机店','那家咖啡店','那家店','那个地方','那里','那儿','起点',
        '休息一下','找个地方坐一坐','找地方休息','找个地方坐一会','找个地方坐坐','我累了','我走累了',
        '找个座位','找个空位','附近有座位吗','哪里可以坐下','我累了找个地方坐坐','沙发','座位','休息区',
        '坐下','站起来','起身','抓娃娃','娃娃机','翻牌','记忆翻牌','玩翻牌','寻宝','开始寻宝','寻宝线索','玩游戏'
    )
    # Use a set of activity + location descriptions for visits whose shop name
    # the wearer doesn't remember. They can be used with both queries and routes.
    foreach ($activity in @('喝咖啡','喝拿铁','喝奶茶','喝茶','看书','买书','吃饭','吃火锅','买衣服','买面包','看电影','休息')) {
        foreach ($suffix in @('的地方','的那家店','的店','的那家','的那个地方')) {
            $places += $activity + $suffix
        }
    }
    $route = [System.Speech.Recognition.GrammarBuilder]::new()
    $route.Culture = $culture
    function Add-PhraseChoices {
        param([string[]] $Phrases, [int] $Minimum = 0)
        $choices = [System.Speech.Recognition.Choices]::new($Phrases)
        $element = [System.Speech.Recognition.GrammarBuilder]::new($choices)
        $element.Culture = $culture
        $route.Append($element, $Minimum, 1)
    }
    Add-PhraseChoices @('请','麻烦','请你','麻烦你','能','能不能','可以','请问')
    Add-PhraseChoices @('去','到','带我','带我去','我要去','我要到','我想去','回','回到','带我回','带我回去','带我回到','导航到','找','帮我找','带我到','领我去','领我回','我想','导游带我去','请导游带我去','机器人带我去','告诉我','这里有','附近有','去哪里能买到')
    Add-PhraseChoices @('最近的','离我最近的','离这儿最近的','附近的','刚才','刚才的','上次','上次的','我刚去的','之前去过的','刚才去过的','上次去过的','本层的','地下一层','地下一层的','地下的','负一楼','一楼','一楼的','二楼','二楼的','三楼','三楼的','四楼','四楼的','五楼','五楼的')
    Add-PhraseChoices @('绿色招牌','绿色门头','蓝色招牌','红色招牌','橙色招牌','黄色招牌','棕色招牌','绿色招牌的','红色招牌的','蓝色招牌的')
    Add-PhraseChoices ($places | Select-Object -Unique) 1
    $travel = @(
        '不走扶梯','不坐扶梯','请别走扶梯','不要走扶梯','不要坐扶梯','我不想坐扶梯','我不想走扶梯','别走扶梯',
        '只坐直梯','只乘直梯','坐电梯','避开扶梯','不走楼梯','走无障碍路线','用时最快',
        '只走扶梯','只坐扶梯','只乘扶梯','我不想坐直梯','不坐直梯','不坐电梯','避开直梯','不要坐直梯',
        '我想坐扶梯','我想坐直梯','不要坐电梯','可以坐扶梯'
    )
    Add-PhraseChoices ($travel + @('怎么走','在哪里','在哪一层','在几楼','叫什么名字','有多远','吧','吗','去'))
    $navigation = [System.Speech.Recognition.Grammar]::new($route)
    $navigation.Priority = 58
    $recognizer.LoadGrammar($navigation)

    $commands = [System.Speech.Recognition.GrammarBuilder]::new()
    $commands.Culture = $culture
    $named += $travel
    $named += @(
        '我现在在哪里','我在哪','我现在在几楼','我去过哪些地方','我刚才去了哪里','还有多远','还要多久',
        '请机器人带我去有铃铛标志的店','请导游带我去有鲸尾标志的店','回有铃铛商标的咖啡店','带我回刚才看到金环喷泉的地方',
        '导游换上蓝色披风','导游换上红色披风','换上银色披风','换成澜鳐','换成银翼','换回赤隼','机器人换成银翼','换上红披风','换上蓝披风',
        '请导游带路','机器人带我参观','导游等一下','导游不用跟了','现在带我过去','请介绍一下这里',
        '请导游','叫导游','请导游陪我走走','带我参观','开始导览','下一站','导游下一站','导游带我逛一圈','结束导览','导游再见','不用跟了','介绍一下这里','等一下','继续带路',
        '结束导航','暂停导航','暂停','继续导航','继续','出发','原路返回','带我原路返回','带我过去',
        '坐下','我想坐下','坐一会儿','站起来','起身','继续逛','我想休息一下',
        '第一个','第二个','第三个','第四个','第五个','就去那家','最近的','二楼那家','上一家店'
    )
    $commands.Append([System.Speech.Recognition.Choices]::new([string[]]$named))
    $control = [System.Speech.Recognition.Grammar]::new($commands)
    $control.Priority = 58
    $recognizer.LoadGrammar($control)
    $free = [System.Speech.Recognition.DictationGrammar]::new()
    $free.Weight = 0.07
    $recognizer.LoadGrammar($free)
    if ($marine) { $recognizer.MaxAlternates = 12 }
    $recognizer.SetInputToDefaultAudioDevice()
    if ($env:IMN_READY -eq '1') { [Console]::Error.WriteLine('mic-ready') }
    $recognizer.EndSilenceTimeout = [TimeSpan]::FromMilliseconds(650)
    $recognizer.EndSilenceTimeoutAmbiguous = [TimeSpan]::FromMilliseconds(1050)
    $result = $recognizer.Recognize([TimeSpan]::FromSeconds(6))
    # Do not force every short sound into a navigation command. For a low
    # confidence transcript, require at least one navigation cue in the n-best list.
    if ($null -ne $result -and $result.Grammar -eq $free -and $result.Confidence -lt 0.6 -and $null -ne $result.Audio) {
        $evidence = ($result.Alternates | ForEach-Object { $_.Text }) -join '|'
        $transport = $result.Text.Length -le 7 -and $evidence -match '扶梯|直梯|电梯|不想坐|最快' -and $result.Text -notmatch '去|找|到|哪里|几楼|[一二三四五]楼'
        $plausible = $transport -or $evidence -match '标志|商标|图案|铃铛|鲸尾|娃娃|鲸鲨|水母|展厅|水族馆|海月|海龟|鲨鱼|鳐鱼|珊瑚|隧道|小丑鱼|壁画|鱼群|蓝色|粉色|披风|铠甲|赤隼|银翼|澜鳐|导游|导览|下一站|跟了|带路|机器人|介绍|等一下|去|带我|到|楼|层|导航|退回|领我|商店|超市|厕所|卫生间|洗手间|门口|书店|咖啡|拿铁|茶|面包|火锅|电影|玩具|衣服|休息|圆环|环灯|飞鸟|纸鹤|山水灯柱|水池|光瀑|玻璃桥|连桥|喷泉|刚才|上次|暂停|继续|那里|出发|返回'
        # For a short viewing request, the verb may survive in the n-best list
        # even if the animal's name was lost. Require strong acoustic evidence
        # and a known animal in the second pass before accepting such a route.
        $viewing = $marine -and !$plausible -and $result.Text.Length -le 7 -and $evidence -match '看'
        if (!$plausible -and !$viewing) { [Console]::Write($result.Text); return }
        # A short transfer preference is easier to distinguish in its own
        # grammar. Reuse this utterance in RAM without opening the microphone again.
        $buffer = [IO.MemoryStream]::new()
        try {
            $result.Audio.WriteToWaveStream($buffer)
            $buffer.Position = 0
            $recognizer.SetInputToNull()
            $recognizer.UnloadGrammar($free)
            if ($transport) {
                $recognizer.UnloadGrammar($navigation)
                $recognizer.UnloadGrammar($control)
                $choices = [System.Speech.Recognition.GrammarBuilder]::new()
                $choices.Culture = $culture
                $choices.Append([System.Speech.Recognition.Choices]::new([string[]]$travel))
                $recognizer.LoadGrammar([System.Speech.Recognition.Grammar]::new($choices))
            }
            $recognizer.SetInputToWaveStream($buffer)
            $candidate = $recognizer.Recognize()
            if ($null -ne $candidate -and $candidate.Confidence -ge 0.76) {
                if (!$viewing -or ($candidate.Confidence -ge 0.92 -and $candidate.Text -match '看' -and
                    @($sights | Where-Object { $candidate.Text.Contains($_) }).Count -gt 0)) { $result = $candidate }
            }
        } finally {
            $buffer.Dispose()
        }
    }
    if ($null -ne $result) { [Console]::Write($result.Text) }
} finally {
    $recognizer.Dispose()
}
